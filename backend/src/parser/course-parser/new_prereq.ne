# ==============================================================================
# UNIFIED PREREQUISITE GRAMMAR v10 (Syntax & List Safety Fixes)
# File: backend/src/parser/course-parser/new_prereq.ne
# ==============================================================================

@preprocessor typescript

@lexer lexer

@{%
  import {
    createLogicalNode,
    createCourseNode,
    createConstraintNode,
    createAttributeNode,
    deepFlatten,
    createQueryNode,
  } from "./parser.service";

  // --- CHAIN PROCESSOR ---
  // converting flat lists "A, B, or C" into logical trees
  function processChain(head: any, tail: any[]) {
    if (!tail || tail.length === 0) return head;
    const items = [head];
    const ops = [];

    for (const t of tail) {
      // tail element is: [ _, Separator, _, Atom ]
      const opToken = t[1];
      const item = t[3];

      let type = 'COMMA';

      // robustly determine if separator is AND, OR, or COMMA
      if (opToken && opToken.type) type = opToken.type;
      else if (Array.isArray(opToken)) {
         const flatOp = deepFlatten(opToken);
         if (flatOp && typeof flatOp === 'object' && flatOp.type) type = flatOp.type;
         else if (Array.isArray(flatOp)) {
            const last = flatOp.find((x: any) => x && (x.type === 'and' || x.type === 'or'));
            type = last ? last.type : 'comma';
         }
      }
      ops.push(type);
      items.push(item);
    }

    const hasOr = ops.some(o => o === 'or');
    const hasAnd = ops.some(o => o === 'and');

    // "A, B, or C" -> OR
    if (hasOr && !hasAnd) return createLogicalNode('OR', items);

    // "A, B, and C" -> AND
    if ((hasAnd && !hasOr) || (!hasAnd && !hasOr)) return createLogicalNode('AND', items);

    // "A and B or C" -> Mixed logic split by OR
    if (hasOr && hasAnd) {
      let currentAndGroup = [items[0]];
      const orGroups = [];
      for (let i = 0; i < ops.length; i++) {
        if (ops[i] === 'or') {
          if (currentAndGroup.length === 1) orGroups.push(currentAndGroup[0]);
          else orGroups.push(createLogicalNode('AND', currentAndGroup));
          currentAndGroup = [items[i+1]];
        } else {
          currentAndGroup.push(items[i+1]);
        }
      }
      if (currentAndGroup.length === 1) orGroups.push(currentAndGroup[0]);
      else orGroups.push(createLogicalNode('AND', currentAndGroup));
      return createLogicalNode('OR', orGroups);
    }

    return createLogicalNode('AND', items);
  }
%}

# ==============================================================================
# 1. ENTRY POINT
# ==============================================================================

Main -> _ SemicolonExpr _ {% d => deepFlatten(d[1]) %}

# Semicolons are the strongest separator (Level 0)
SemicolonExpr -> SemicolonExpr _ ";" (_ %and):? _ ChainExpr {%
    d => createLogicalNode('AND', [d[0], d[5]])
  %}
  | ChainExpr {% d => d[0] %}

# ==============================================================================
# 2. CHAIN EXPRESSION
# ==============================================================================

# Structure: Atom ( _ Separator _ Atom )*
ChainExpr -> Atom ( _ Separator _ Atom ):* {%
  d => processChain(d[0], d[1])
%}

Separator ->
    ","                 {% d => ({ type: 'comma' }) %}
  | %and                {% d => ({ type: 'and' }) %}
  | %or                 {% d => ({ type: 'or' }) %}
  | "," _ %and          {% d => ({ type: 'and' }) %}
  | "," _ %or           {% d => ({ type: 'or' }) %}

# ==============================================================================
# 3. ATOMS
# ==============================================================================

Atom ->
    "(" _ SemicolonExpr _ ")"   {% d => d[2] %}
  | GradeRequirement            {% d => d[0] %}
  | MajorRequirement            {% d => d[0] %}
  | StandingRequirement         {% d => d[0] %}
  | QuantifiedReq               {% d => d[0] %}
  | QuantifiedDept              {% d => d[0] %}
  | SlashNotation               {% d => d[0] %}
  | Course                      {% d => d[0] %}

  # --- IGNORED / UNKNOWN ---
  | IgnoredRequirement          {% d => d[0] %}
  | UnknownPhrase               {% d => d[0] %}

# ==============================================================================
# 4. SPECIFIC REQUIREMENTS
# ==============================================================================

# Grade Req ("C or higher in CSE 101, CSE 102")
GradeRequirement -> %GRADE _ %or _ (%higher | %better) _ (%IN_KW | ":") _ GradeCourseList {%
  d => createConstraintNode(d[0].value, d[7])
%}

# Safe List Handling for Grade Courses
GradeCourseList -> Course ( _ ("," | %or | %and) _ Course ):* {%
  d => {
    const first = d[0];
    const rest = d[1];
    if (!rest || rest.length === 0) return first;

    const ops = rest.map((r: any) => {
       const op = r[1][0];
       return op.type || op.text;
    });

    const hasOr = ops.some((o: string) => o && o.toLowerCase().includes('or'));
    const courses = [first, ...rest.map((r: any) => r[3])];

    return createLogicalNode(hasOr ? 'OR' : 'AND', courses);
  }
%}

# Major Req
MajorRequirement -> MajorList _ (%major | %minor) {%
  d => {
    const majors = d[0];
    const type = d[2].value.toUpperCase();
    if (majors.length === 1) return createAttributeNode(type, majors[0]);
    return createLogicalNode("OR", majors.map((m: string) => createAttributeNode(type, m)));
  }
%}

MajorList -> %MAJOR_CODE ( _ ("," | %or) _ %MAJOR_CODE ):* {%
  d => {
    const first = d[0].value;
    const rest = d[1].map((r: any) => r[3].value);
    return [first, ...rest];
  }
%}

# Standing Req
StandingRequirement -> StandingList _ (%standing | %status) {%
  d => {
    const codes = d[0];
    if (codes.length === 1) return createAttributeNode("STANDING", codes[0], ">=");
    return createLogicalNode("OR", codes.map((c: string) => createAttributeNode("STANDING", c, "=")));
  }
%}

StandingList -> %STANDING_CODE ( _ ("," | %or) _ %STANDING_CODE ):* {%
  d => {
    const first = d[0].value;
    const rest = d[1].map((r: any) => r[3].value);
    return [first, ...rest];
  }
%}

# Quantified ("One of the following...")
QuantifiedReq -> NumberWord _ %of _ (%the _ %following):? ":":? _ MixedList {%
  d => ({ type: 'MINIMUM_OF', count: d[0], children: d[7].children || [d[7]] })
%}

QuantifiedDept -> NumberWord _ %MAJOR_CODE _ %courses {%
  d => createQueryNode({
    department: d[2].value,
    minCount: d[0]
  })
%}

# Mixed List (Courses OR Ignored Phrases) with SAFE EXTRACTION
MixedList -> (Course | IgnoredRequirement) ( _ ("," | %or) _ (Course | IgnoredRequirement) ):* {%
  d => {
     // d[0] is [Atom] (from sub-rule parenthesis) -> extract index 0
     const head = d[0][0];
     const tail = d[1];
     const items = [head];

     if (tail && tail.length > 0) {
        tail.forEach((t: any) => {
           // t is [_, Separator, _, [Atom]] -> extract Atom at index 3
           if (t && t[3]) {
             items.push(t[3][0]);
           }
        });
     }

     // Mixed lists in "One of the following" are implicitly OR
     return createLogicalNode('OR', items);
  }
%}

# Slash
SlashNotation -> %COURSE_CODE ( "/" %NUMBER ):+ {%
  d => {
    const firstFull = d[0].value;
    const parts = firstFull.split(" ");
    const dept = parts[0];
    const numbers = d[1].map((r: any) => r[1].value);
    const courses = [firstFull, ...numbers.map((n: string) => `${dept} ${n}`)].map(c => createCourseNode(c));
    return createLogicalNode('OR', courses);
  }
%}

# Basics
Course -> %COURSE_CODE {% d => createCourseNode(d[0].value) %}

NumberWord ->
    %one {% () => 1 %} | %two {% () => 2 %} | %three {% () => 3 %} | %four {% () => 4 %} | %five {% () => 5 %}

# ==============================================================================
# 5. IGNORED / UNKNOWN HANDLERS
# ==============================================================================

IgnoredRequirement ->
    # 1. Permissions (Fixed: added : before +)
    %permission _ (%of _):? (%instructor | %department | %coordinator | %director | %program):+
    {% d => ({ type: 'UNKNOWN', text: "Permission Requirement" }) %}

  | # 2. Placement Scores (Fixed: added : before +, replaced %in with %IN_KW)
    (%level | %score) _ %NUMBER (_ %or _ (%higher | %better)):? _ (%on | %IN_KW | %of) _ (%the):? _ (%math | %writing | %chemistry | %placement | %exam):+
    {% d => ({ type: 'UNKNOWN', text: "Placement Exam Score" }) %}

  | (%math | %writing | %chemistry) _ %placement _ (%level | %score) _ %NUMBER
    {% d => ({ type: 'UNKNOWN', text: "Placement Exam Score" }) %}
  | %MPE _ %level _ %NUMBER
    {% d => ({ type: 'UNKNOWN', text: "MPE Score" }) %}

  | # 3. GenEds
    (%DEC | %SBC) _ %WORD
    {% d => ({ type: 'UNKNOWN', text: "GenEd Requirement" }) %}
  | %satisfaction _ %of _ %entry _ %skill
    {% d => ({ type: 'UNKNOWN', text: "Entry Skill Requirement" }) %}
  | %Any _ %NUMBER _ %level _ %course
    {% d => ({ type: 'UNKNOWN', text: "Any Level Course" }) %}

  | # 4. Stray Keywords
    (%major | %minor | %standing | %status | %IN_KW)
    {% d => ({ type: 'UNKNOWN', text: d[0][0].value }) %}

UnknownPhrase -> %UNKNOWN_PHRASE {% d => ({ type: 'UNKNOWN', text: d[0].value }) %}

_ -> %WS:* {% () => null %}

# ==============================================================================
# 6. LEXER
# ==============================================================================
@{%
import moo from "moo";

const lexer = moo.compile({
  WS:      /[ \t\u00A0]+/,

  "or":        /\b[Oo][Rr]\b/,
  "and":       /\b[Aa][Nn][Dd]\b/,
  "better":    /\b[Bb][Ee][Tt][Tt][Ee][Rr]\b/,
  "higher":    /\b[Hh][Ii][Gg][Hh][Ee][Rr]\b/,
  "IN_KW":     /\b[Ii][Nn]\b/,
  "major":     /\b[Mm][Aa][Jj][Oo][Rr]\b/,
  "minor":     /\b[Mm][Ii][Nn][Oo][Rr]\b/,
  "standing":  /\b[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]\b/,
  "status":    /\b[Ss][Tt][Aa][Tt][Uu][Ss]\b/,
  "of":        /\b[Oo][Ff]\b/,
  "the":       /\b[Tt][Hh][Ee]\b/,
  "following": /\b[Ff][Oo][Ll][Ll][Oo][Ww][Ii][Nn][Gg]\b/,
  "courses":   /\b[Cc][Oo][Uu][Rr][Ss][Ee][Ss]?\b/,
  "Any":       /\b[Aa][Nn][Yy]\b/,

  // Permission Keywords
  "permission": /\b[Pp][Ee][Rr][Mm][Ii][Ss][Ss][Ii][Oo][Nn]\b/,
  "instructor": /\b[Ii][Nn][Ss][Tt][Rr][Uu][Cc][Tt][Oo][Rr]\b/,
  "department": /\b[Dd][Ee][Pp][Aa][Rr][Tt][Mm][Ee][Nn][Tt]\b/,
  "director":   /\b[Dd][Ii][Rr][Ee][Cc][Tt][Oo][Rr]\b/,
  "coordinator":/\b[Cc][Oo][Oo][Rr][Dd][Ii][Nn][Aa][Tt][Oo][Rr]\b/,
  "program":    /\b[Pp][Rr][Oo][Gg][Rr][Aa][Mm]\b/,

  // Placement/Score Keywords
  "level":     /\b[Ll][Ee][Vv][Ee][Ll]\b/,
  "score":     /\b[Ss][Cc][Oo][Rr][Ee]\b/,
  "on":        /\b[Oo][Nn]\b/,
  "math":      /\b(?:[Mm][Aa][Tt][Hh]|[Mm][Aa][Tt][Hh][Ee][Mm][Aa][Tt][Ii][Cc][Ss])\b/,
  "writing":   /\b[Ww][Rr][Ii][Tt][Ii][Nn][Gg]\b/,
  "chemistry": /\b[Cc][Hh][Ee][Mm][Ii][Ss][Tt][Rr][Yy]\b/,
  "placement": /\b[Pp][Ll][Aa][Cc][Ee][Mm][Ee][Nn][Tt]\b/,
  "exam":      /\b(?:[Ee][Xx][Aa][Mm]|[Ee][Xx][Aa][Mm][Ii][Nn][Aa][Tt][Ii][Oo][Nn])\b/,
  "MPE":       /\bMPE\b/,
  "DEC":       /D\.?E\.?C\.?/,
  "SBC":       /\bSBC\b/,
  "satisfaction": /\b[Ss][Aa][Tt][Ii][Ss][Ff][Aa][Cc][Tt][Ii][Oo][Nn]\b/,
  "entry":     /\b[Ee][Nn][Tt][Rr][Yy]\b/,
  "skill":     /\b[Ss][Kk][Ii][Ll][Ll]\b/,

  "one":   /\b[Oo][Nn][Ee]\b/,
  "two":   /\b[Tt][Ww][Oo]\b/,
  "three": /\b[Tt][Hh][Rr][Ee][Ee]\b/,
  "four":  /\b[Ff][Oo][Uu][Rr]\b/,
  "five":  /\b[Ff][Ii][Vv][Ee]\b/,

  ",": ",",
  ";": ";",
  ":": ":",
  "/": "/",
  "(": "(",
  ")": ")",

  COURSE_CODE: /[A-Za-z]{3}\s+\d{3}[A-Za-z]?/,

  NUMBER:      { match: /[0-9]+(?:\+)?/, value: (s: any) => s },

  GRADE:       { match: /[A-DF][+-]?(?=\s+[Oo][Rr]\s+(?:[Hh][Ii][Gg][Hh][Ee][Rr]|[Bb][Ee][Tt][Tt][Ee][Rr]))/, value: (x: any) => x.toUpperCase() },
  MAJOR_CODE:  /[A-Z]{3}(?=\s+(?:[Mm][Aa][Jj][Oo][Rr]|[Mm][Ii][Nn][Oo][Rr]|[Oo][Rr])|,|\s*$)/,
  STANDING_CODE: /[Uu]\d+(?=\s+(?:[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]|[Ss][Tt][Aa][Tt][Uu][Ss])|\s*,|\s+[Oo][Rr])/,
  WORD:        /[A-Z]+/,

  UNKNOWN_PHRASE: {
    match: /(?:https?:\/\/[^\s,;)]+|[^,;()]+?)(?=\s*(?:,|$|;|\bor\b|\band\b))/,
    value: (s: any) => s.trim(),
    lineBreaks: true
  },

  UNEXPECTED: { match: /./, lineBreaks: true }
});
%}
