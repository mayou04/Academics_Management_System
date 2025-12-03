# ==============================================================================
# UNIFIED PREREQUISITE GRAMMAR v19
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
    createQueryNode,
    deepFlatten,
  } from "./parser.service";

  // --- HELPER: Safe Token Accessor ---
  const getVal = (d: any) => {
    if (!d) return null;
    if (Array.isArray(d) && d.length > 0) return getVal(d[0]);
    if (d && d.value) return d.value;
    if (d && d.text) return d.text;
    return d;
  };

  // --- HELPER: Logic Processor with Department Back-filling ---
  // Handles: "CHE 332 or 326" -> CHE 326
  function processGradeChain(head: any, tail: any[]) {
    if (!tail || tail.length === 0) return head;

    // Attempt to extract department from head if it is a course node
    let lastDept = null;
    if (head && head.type === 'COURSE' && head.courseId) {
        lastDept = head.courseId.split(' ')[0];
    }

    const items = [head];
    const ops = [];

    for (const t of tail) {
      const opToken = t[1];
      let item = getVal(t[3]);

      // If item is just a number (e.g. "326") and we have a dept, convert to CourseNode
      if (typeof item === 'string' && /^\d+$/.test(item) && lastDept) {
          item = createCourseNode(`${lastDept} ${item}`);
      }

      // Update department for next iteration if current item is a course
      if (item && item.type === 'COURSE' && item.courseId) {
         lastDept = item.courseId.split(' ')[0];
      }

      let type = 'comma';
      if (opToken) {
         const raw = getVal(opToken);
         if (raw === ',' || raw === ';') type = 'and';
         if (raw && /or/i.test(raw)) type = 'or';
         if (raw && /and/i.test(raw)) type = 'and';
      }
      ops.push(type);
      items.push(item);
    }

    const hasOr = ops.some(o => o === 'or');
    let res;
    if (hasOr) res = createLogicalNode('OR', items);
    else res = createLogicalNode('AND', items);

    return res;
  }

  // --- STANDARD LOGIC PROCESSOR ---
  function processChain(head: any, tail: any[]) {
    if (!tail || tail.length === 0) return head;
    const items = [head];
    const ops = [];

    for (const t of tail) {
      const opToken = t[1];
      const item = t[3];
      let type = 'comma';

      if (opToken) {
         const raw = getVal(opToken);
         if (raw === ',' || raw === ';') type = 'and';
         if (raw && /or/i.test(raw)) type = 'or';
         if (raw && /and/i.test(raw)) type = 'and';
      }

      ops.push(type);
      items.push(item);
    }

    const hasOr = ops.some(o => o === 'or');
    if (hasOr) return createLogicalNode('OR', items);
    return createLogicalNode('AND', items);
  }
%}

# ==============================================================================
# 1. ENTRY POINT
# ==============================================================================

Main -> _ SemicolonExpr _ {% d => d[1] %}

# Handle "; and" / "; or" pattern
SemicolonExpr ->
    ChainExpr _ ";" _ (%and | %or):? _ SemicolonExpr {% d => createLogicalNode('AND', [d[0], d[6]]) %}
  | ChainExpr                       {% d => d[0] %}

# ==============================================================================
# 2. LOGIC CHAIN
# ==============================================================================

ChainExpr ->
    PreNoise:? Atom ( _ Separator _ Atom ):* PostNoise:? {%
  d => processChain(d[1], d[2])
%}

# Swallow "One of the following:" or "Prerequisites:"
PreNoise -> ( %NOISE_PHRASE | %COREQ_KW ) _ (":" | _ ) _ {% () => null %}
PostNoise -> _ "." {% () => null %}

Separator ->
    ","             {% d => ({ type: 'comma', value: ',' }) %}
  | %and            {% d => ({ type: 'and', value: 'and' }) %}
  | %or             {% d => ({ type: 'or', value: 'or' }) %}
  | "," _ %and      {% d => ({ type: 'and', value: 'and' }) %}
  | "," _ %or       {% d => ({ type: 'or', value: 'or' }) %}
  | "/"             {% d => ({ type: 'or', value: 'or' }) %}

# ==============================================================================
# 3. ATOMS (The Islands)
# ==============================================================================

Atom ->
    "(" _ SemicolonExpr _ ")"   {% d => d[2] %}          # Strict Logic Parentheses
  | StandingRequirement         {% d => d[0] %}          # U3/U4 Standing
  | PlacementRequirement        {% d => d[0] %}          # "Level 4 on Math Placement"
  | GradeRequirement            {% d => d[0] %}          # "C or higher"
  | MajorRequirement            {% d => d[0] %}          # Major/Minor
  | SlashNotation               {% d => d[0] %}          # "PHY 122/124"
  | CourseOrHigher              {% d => d[0] %}          # "MAT 126 or higher"
  | Course                      {% d => d[0] %}          # "CSE 101"
  | Corequisite                 {% d => d[0] %}          # "Corequisite CSE 101"
  | %NUMBER                     {% d => createCourseNode(getVal(d[0])) %} # "326" (Partial Course)
  | CatchAllText                {% d => d[0] %}          # Fallback

Corequisite ->
    %COREQ_KW _ Course {%
      d => {
        const c = d[2];
        c.isCorequisite = true;
        return c;
      }
    %}

# ==============================================================================
# 4. STRICT RULES
# ==============================================================================

# --- Grade Req: "C or higher in CHE 129 or CHE 131" ---
# Handles implicit department logic via GradeCourseList
GradeRequirement ->
    %GRADE _ (%OR_HIGHER | %OR_BETTER) _ GradeConnector _ GradeCourseList  {%
      d => createConstraintNode(getVal(d[0]), d[6])
    %}
  | Course _ "(" _ %GRADE _ (%OR_HIGHER | %OR_BETTER) _ ")"      {% d => createConstraintNode(getVal(d[4]), d[0]) %}

GradeConnector ->
    %IN_KW
  | ":"
  | %NOISE_PHRASE
  | %IN_KW _ %NOISE_PHRASE
  | %IN_KW _ ":"

# Accepts Course OR Number (e.g. "CHE 332 or 326")
GradeCourseList -> (Course | %NUMBER) ( _ ("," | %or | %and) _ (Course | %NUMBER) ):* {%
  d => {
    const head = Array.isArray(d[0]) ? getVal(d[0]) : d[0];
    const tail = d[1];
    if (!tail || tail.length === 0) return head;
    return processGradeChain(head, tail);
  }
%}

# --- Placement Exams (AMS 103/104 Fix) ---
# Handles "Level 2+", "or higher"
PlacementRequirement ->
    ("Level" | "level") _ %NUMBER _ ("+" _):? (%OR_HIGHER _):? ("on" | "in") _ ("the" _):? CatchAllText {% () => null %}
  | ("Placement" | "placement") _ ("Level" | "level") _ %NUMBER _ ("+" _):? (%OR_HIGHER _):? ("on" | "in") _ ("the" _):? CatchAllText {% () => null %}
  | %NUMBER _ "+" _ ("on" | "in") _ ("the" _):? CatchAllText {% () => null %}

# --- Course or higher (e.g., "MAT 126 or higher") ---
CourseOrHigher -> Course _ (%OR_HIGHER | %OR_BETTER) {%
  d => {
    const course = d[0];
    const parts = course.courseId.split(" ");
    const dept = parts[0];
    const num = parseInt(parts[1], 10);
    return createQueryNode({
        department: dept,
        minNumber: num,
        minCount: 1
    });
  }
%}

# --- Major Req (EGL 204 Fix) ---
MajorRequirement -> MajorList _ MajorSuffix {%
  d => {
    const majors = d[0];
    const type = d[2];

    if (type === "MAJOR" || type === "MINOR") {
        if (majors.length === 1) return createAttributeNode(type, majors[0]);
        return createLogicalNode("OR", majors.map((m: string) => createAttributeNode(type, m)));
    }

    // "Major or Minor" logic
    if (type === "MAJOR_OR_MINOR") {
        const nodes = majors.map((m: string) =>
            createLogicalNode("OR", [
                createAttributeNode("MAJOR", m),
                createAttributeNode("MINOR", m)
            ])
        );
        if (nodes.length === 1) return nodes[0];
        return createLogicalNode("OR", nodes);
    }
  }
%}

MajorSuffix ->
    (%major | "Program")          {% () => "MAJOR" %}
  | %minor                        {% () => "MINOR" %}
  | %major _ "or" _ %minor        {% () => "MAJOR_OR_MINOR" %}
  | %minor _ "or" _ %major        {% () => "MAJOR_OR_MINOR" %}

MajorList -> %MAJOR_CODE ( _ ("," | %or | "/") _ %MAJOR_CODE ):* {%
  d => {
    const first = getVal(d[0]);
    const rest = d[1].map((r: any) => getVal(r[3]));
    return [first, ...rest];
  }
%}

# --- Standing Req ---
StandingRequirement -> StandingList _ (%OR_HIGHER _):? ("academic" _):? (%standing | %status) (_ CatchAllText):? {%
  d => {
    const codes = d[0];
    const unknownPhrase = d[4] ? d[4][1] : null;

    let standingResult;
    if (codes.length === 1) standingResult = createAttributeNode("STANDING", codes[0], ">=");
    else standingResult = createLogicalNode("OR", codes.map((c: string) => createAttributeNode("STANDING", c, "=")));

    if (unknownPhrase) {
        return createLogicalNode("AND", [standingResult, unknownPhrase]);
    }
    return standingResult;
  }
%}

StandingList -> %STANDING_CODE ( _ ("," | %or) _ %STANDING_CODE ):* {%
  d => {
    const first = getVal(d[0]);
    const rest = d[1].map((r: any) => getVal(r[3]));
    return [first, ...rest];
  }
%}

# --- Slash Notation ---
SlashNotation -> %COURSE_CODE ( _ "/" _ ( %COURSE_CODE | %NUMBER ) ):+ {%
  d => {
    const firstFull = getVal(d[0]);
    const parts = firstFull.split(" ");
    const dept = parts[0];
    const rest = d[1].map((r: any) => {
        const val = getVal(r[3]);
        return /^\d+/.test(val) ? `${dept} ${val}` : val;
    });
    const courses = [firstFull, ...rest].map(c => createCourseNode(c));
    return createLogicalNode('OR', courses);
  }
%}

# --- Basic Course ---
Course -> %COURSE_CODE {% d => createCourseNode(getVal(d[0])) %}

# ==============================================================================
# 5. THE CATCH-ALL
# ==============================================================================

CatchAllText -> NonLogicWord ( _ NonLogicWord ):* {%
  d => {
    const first = d[0];
    const rest = d[1].map((r: any) => r[1]).join(" ");
    const fullText = rest ? first + " " + rest : first;
    return { type: 'UNKNOWN', text: fullText.trim() };
  }
%}

NonLogicWord ->
    %WORD           {% d => getVal(d[0]) %}
  | %NUMBER         {% d => getVal(d[0]) %}
  | %URL            {% d => "LINK" %}
  | %major          {% d => "major" %}
  | %minor          {% d => "minor" %}
  | %standing       {% d => "standing" %}
  | %status         {% d => "status" %}
  | %higher         {% d => "higher" %}
  | %better         {% d => "better" %}
  | %OR_HIGHER      {% d => "or higher" %}
  | %OR_BETTER      {% d => "or better" %}
  | %IN_KW          {% d => "in" %}
  | %GRADE          {% d => getVal(d[0]) %}
  | %MAJOR_CODE     {% d => getVal(d[0]) %}
  | %UNKNOWN_CHAR   {% d => getVal(d[0]) %}
  | ":"             {% d => ":" %}
  | "+"             {% d => "+" %}
  | "-"             {% d => "-" %}
  | "."             {% d => "." %}
  | "("             {% d => "(" %}
  | ")"             {% d => ")" %}

_ -> %WS:* {% () => null %}

# ==============================================================================
# 6. LEXER
# ==============================================================================
@{%
import moo from "moo";

const lexer = moo.compile({
  WS:      /[ \t\u00A0]+/,

  URL:     /https?:\/\/[^\s]+/,

  // 1. LOGIC OPERATORS
  "OR_HIGHER": { match: /\b[Oo][Rr]\s+[Hh][Ii][Gg][Hh][Ee][Rr]\b/, value: s => "OR_HIGHER" },
  "OR_BETTER": { match: /\b[Oo][Rr]\s+[Bb][Ee][Tt][Tt][Ee][Rr]\b/, value: s => "OR_BETTER" },
  "or":        /\b[Oo][Rr]\b/,
  "and":       /\b[Aa][Nn][Dd]\b/,
  ",":         ",",
  ";":         ";",
  "(":         "(",
  ")":         ")",
  "/":         "/",

  // 2. NOISE PHRASES
  NOISE_PHRASE: /[Oo]ne [Oo]f [Tt]he [Ff]ollowing|[Tt]wo [Oo]f [Tt]he [Ff]ollowing|[Aa]ny [Oo]ne [Oo]f [Tt]he [Ff]ollowing|[Tt]he [Ff]ollowing/,
  COREQ_KW:    /\b[Cc]orequisite:?|\b[Cc]o-requisite:?/,

  // 3. STRICT KEYWORDS
  "better":    /\b[Bb][Ee][Tt][Tt][Ee][Rr]\b/,
  "higher":    /\b[Hh][Ii][Gg][Hh][Ee][Rr]\b/,
  "IN_KW":     /\b[Ii][Nn]\b/,
  "major":     /\b[Mm][Aa][Jj][Oo][Rr]\b/,
  "minor":     /\b[Mm][Ii][Nn][Oo][Rr]\b/,
  "standing":  /\b[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]\b/,
  "status":    /\b[Ss][Tt][Aa][Tt][Uu][Ss]\b/,

  // 4. DATA TOKENS
  COURSE_CODE: /[A-Z]{3}\s+\d{3}[A-Z]?/,
  GRADE:       { match: /\b[A-DF][+-]?\b/, value: x => x.toUpperCase() },
  MAJOR_CODE:  /\b[A-Z]{3}\b/,
  STANDING_CODE: /\b[Uu][1-4]\b/,

  // 5. GENERIC WORDS
  NUMBER:      { match: /[0-9]+/, value: s => s },
  WORD:        { match: /[a-zA-Z_]+/, value: s => s },

  // 6. SYMBOLS
  UNKNOWN_CHAR: { match: /[^,;()\/ \t\u00A0\n\r]+/, value: s => s },
});
%}
