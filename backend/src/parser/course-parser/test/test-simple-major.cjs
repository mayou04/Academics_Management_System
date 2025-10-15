const nearley = require("nearley");
const grammar = require("../prereq.cjs");

console.log('Testing simple major requirement...');

try {
  const parser = new nearley.Parser(nearley.Grammar.fromCompiled(grammar));
  parser.feed("CSE major");
  
  console.log('Parse results:', parser.results.length);
  if (parser.results.length > 0) {
    console.log('Result:', JSON.stringify(parser.results[0], null, 2));
  }
} catch (error) {
  console.log('Error:', error.message);
}