const test = require('node:test');
const assert = require('node:assert/strict');
const { parse, compare, report } = require('../public/compare.js');
const values = (text) => parse(text).values;
const diff = (left, right) => compare(values(left), values(right));

test('UTF-8 BOM, export, whitespace, comments, equals and CRLF', () => {
  assert.deepEqual(
    [...values('\ufeff export A = b=c # why\r\n # ignored\r\nB="c#d" # end\r\n')],
    [
      ['A', 'b=c'],
      ['B', 'c#d'],
    ],
  );
});
test('multiline and escaped double quotes', () => {
  assert.deepEqual(
    [...values('A=" x \n y "\nB="x\\ny\\"z"\nC=\'\\n\'')],
    [
      ['A', ' x \n y '],
      ['B', 'x\ny"z'],
      ['C', '\\n'],
    ],
  );
});
test('commands, interpolation and markup remain strings', () => {
  assert.deepEqual(
    [...values('A=$(echo no)\nB=$A\nC=<img src=x>')],
    [
      ['A', '$(echo no)'],
      ['B', '$A'],
      ['C', '<img src=x>'],
    ],
  );
});
test('case-sensitive keys including prototype names', () => {
  assert.equal(values('KEY=1\nkey=2\n__proto__=test\nconstructor=x\nx.y=1\nx-y=2').size, 6);
});
test('last assignment wins and errors exclude the input', () => {
  const { values, issues } = parse('A=test\nA=new\ncanary\nB="bad"canary\nC="canary');
  assert.deepEqual([...values], [['A', 'new']]);
  assert.equal(issues.length, 4);
  assert.doesNotMatch(issues.join(' '), /canary|test|new/);
});
test('an empty value is present', () => {
  assert.deepEqual(
    diff('A=\nB=\nC=', "B=''\nC=0\nD=").map((r) => [r.key, r.status]),
    [
      ['A', 'Missing'],
      ['C', 'Changed'],
      ['D', 'Extra'],
      ['B', 'Match'],
    ],
  );
});
test('comparison is independent of order and quotes', () => {
  assert.deepEqual(
    diff('A=a\nB="b"', "B=b\nA='a'").map((r) => r.status),
    ['Match', 'Match'],
  );
});
test('the text report includes differences, never values or unchanged keys', () => {
  const result = report(
    diff('A=canary1\nB=canary2\nSAME=canary', 'B=canary3\nC=canary4\nSAME=canary'),
    1,
  );
  assert.doesNotMatch(result, /canary|SAME/);
  for (const s of ['Missing: A', 'Changed: B', 'Extra: C', '1 parser'])
    assert.ok(result.includes(s));
});
test('both inputs may be empty', () => assert.deepEqual(diff('', '# no keys'), []));
