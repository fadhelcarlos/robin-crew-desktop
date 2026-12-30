// A version carried to where it is signed without all it is made of: most of a setup are parts that didn't change since the
// last one, and those are there already.
//
//   node pieces.mjs cut <the new release's folder> <the pieces' folder>            what is new of it, in a few megabytes
//   node pieces.mjs together <the pieces> <the release before> <the new folder>    all of it again, held byte by byte to what it was
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const is = (b) => createHash('sha256').update(b).digest('hex'), SETUP = 'RobinCrew-Setup.exe', OWN = /^(latest\.(said|yml)|notes\.md|robin-crew-.*\.exe)$/;

/** The setup as its parts, which lie in it as they are, and all that is between them. `had`: the parts whoever puts it together has. */
export function cut(from, to, had = []) {
  rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true }); const setup = readFileSync(path.join(from, SETUP)), parts = readdirSync(from).filter((n) => n.endsWith('.pack')).map((n) => { const b = readFileSync(path.join(from, n)), at = setup.indexOf(b); if (at < 0) throw new Error(`${n} is not in the setup.`); return { n, at, size: b.length }; }).sort((a, z) => a.at - z.at);
  const steps = [], fresh = []; let at = 0, own = 0; const between = (end) => { if (end > at) { fresh.push(setup.subarray(at, end)); steps.push(['new', own, end - at]); own += end - at; } };
  for (const p of parts) { between(p.at); steps.push(['part', p.n]); at = p.at + p.size; if (!had.includes(p.n)) copyFileSync(path.join(from, p.n), path.join(to, p.n)); } between(setup.length);
  writeFileSync(path.join(to, 'new.bin'), Buffer.concat(fresh)); writeFileSync(path.join(to, 'steps.json'), JSON.stringify({ steps, sha256: is(setup), size: setup.length })); for (const n of readdirSync(from)) if (OWN.test(n)) copyFileSync(path.join(from, n), path.join(to, n)); return to;
}
/** What it was made of again, and every file of it held to what is said of it. */
export function together(from, before, to) {
  const of = JSON.parse(readFileSync(path.join(from, 'steps.json'), 'utf8')), fresh = readFileSync(path.join(from, 'new.bin')), part = (n) => readFileSync(path.join(existsSync(path.join(from, n)) ? from : before, n)), all = Buffer.concat(of.steps.map((s) => (s[0] === 'new' ? fresh.subarray(s[1], s[1] + s[2]) : part(s[1]))));
  if (all.length !== of.size || is(all) !== of.sha256) throw new Error('The setup did not come out as it was made.');
  rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true }); writeFileSync(path.join(to, SETUP), all); for (const s of of.steps) if (s[0] === 'part') writeFileSync(path.join(to, s[1]), part(s[1])); for (const n of readdirSync(from)) if (OWN.test(n)) copyFileSync(path.join(from, n), path.join(to, n));
  const said = JSON.parse(readFileSync(path.join(to, 'latest.said'), 'utf8')); for (const [target, x] of Object.entries(said.of)) for (const f of [x.program, ...Object.values(x.parts)]) { const n = f.url.split('/').at(-1), b = readFileSync(path.join(to, n)); if (b.length !== f.size || is(b) !== f.sha256) throw new Error(`${target}: ${n} is not what is said of it.`); }
  return `${said.version} is whole: ${readdirSync(to).length} files, the setup ${of.sha256}`;
}

if (import.meta.main ?? process.argv[1]?.endsWith('pieces.mjs')) {
  const [, , does, ...at] = process.argv; if (does === 'cut' && at.length >= 2) console.log(cut(path.resolve(at[0]), path.resolve(at[1]), at.slice(2)));
  else if (does === 'together' && at.length === 3) console.log(together(...at.map((p) => path.resolve(p)))); else { console.error('node pieces.mjs cut <release> <pieces> [parts already there]\nnode pieces.mjs together <pieces> <release before> <new release>'); process.exit(2); }
}
