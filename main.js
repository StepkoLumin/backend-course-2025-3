#!/usr/bin/env node
const fs = require('fs');
const { Command } = require('commander');
const program = new Command();

// --- налаштування виводу помилок ---
program.configureOutput({
  writeErr: (str) => {
    // якщо не передано -i взагалі
    if (str.includes("required option '-i, --input <path>'")) {
      console.error('Please, specify input file');
    }
    // якщо -i передано, але без аргументу
    else if (str.includes("option '-i, --input <path>' argument missing")) {
      console.error('Please, specify input file');
    }
    else {
      console.error(str.trim());
    }
  }
});

// --- параметри командного рядка ---
program
  .requiredOption('-i, --input <path>', 'path to input json file') // обов'язковий параметр
  .option('-o, --output <path>', 'path to output file')
  .option('-d, --display', 'display result to console')
  .option('-v, --variety', 'include variety field in output')
  .option('-l, --length <number>', 'filter: only records with petal.length > number', parseFloat);

program.parse(process.argv);
const opts = program.opts();

// --- перевірки ---
if (!fs.existsSync(opts.input)) {
  console.error('Cannot find input file');
  process.exit(1);
}

if (!opts.output && !opts.display && !opts.variety && !opts.length) {
  process.exit(0);
}

// --- читання JSON ---
const raw = fs.readFileSync(opts.input, 'utf8').trim();
let records = [];

try {
  const parsed = JSON.parse(raw);
  records = Array.isArray(parsed) ? parsed : [parsed];
} catch (err) {
  // Якщо JSON записано построково (NDJSON)
  const lines = raw.split(/\r?\n/).filter(Boolean);
  for (const line of lines) {
    try {
      records.push(JSON.parse(line));
    } catch (e) {}
  }
}

// --- отримання потрібних полів ---
function getField(obj, names) {
  for (const n of names) if (obj[n] !== undefined) return obj[n];
  if (obj.petal && typeof obj.petal === 'object') {
    if (obj.petal.length !== undefined) return obj.petal.length;
  }
  return undefined;
}

const minLength = opts.length;
if (opts.length !== undefined && Number.isNaN(minLength)) {
  console.error('Length must be a number');
  process.exit(1);
}

const outLines = records.map(rec => {
  const petalLength = getField(rec, ['petal.length', 'petal_length', 'petalLength']);
  const petalWidth  = getField(rec, ['petal.width', 'petal_width', 'petalWidth']);
  const variety = rec.variety ?? rec.Variety ?? rec.species ?? rec.Species;

  if (petalLength === undefined || petalWidth === undefined) return null;
  if (minLength !== undefined && !(Number(petalLength) > Number(minLength))) return null;

  let line = `${petalLength} ${petalWidth}`;
  if (opts.variety && variety !== undefined) line += ` ${variety}`;
  return line;
}).filter(Boolean);

// --- вивід результатів ---
if (opts.display) outLines.forEach(l => console.log(l));
if (opts.output) fs.writeFileSync(opts.output, outLines.join('\n'), 'utf8');
