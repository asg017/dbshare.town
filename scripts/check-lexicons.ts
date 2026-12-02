// Each lexicon parses (@atproto/lex-document), its id matches its path, and every
// ref / space collection resolves (town.dbshare.*) or is at least a valid NSID (external).
import { glob, readFile } from 'node:fs/promises'
import { lexiconDocumentSchema } from '@atproto/lex-document'
import { isValidNsid } from '@atproto/syntax'

const root = new URL('../lexicons/', import.meta.url).pathname
const defs = new Set<string>()
const refs: [file: string, ref: string][] = []
const errors: string[] = []
for await (const file of glob('**/*.json', { cwd: root })) {
  try {
    const found: string[] = []
    const json = JSON.parse(await readFile(`${root}/${file}`, 'utf8'), (key, value) => {
      if (key === 'ref' && typeof value === 'string') found.push(value)
      if ((key === 'refs' || key === 'collections') && Array.isArray(value)) found.push(...value)
      return value
    })
    const { id, defs: docDefs } = lexiconDocumentSchema.parse(json)
    if (id !== file.slice(0, -'.json'.length).replaceAll('/', '.')) throw new Error(`id ${id} does not match its path`)
    for (const name of Object.keys(docDefs)) defs.add(`${id}#${name}`)
    for (const ref of found) refs.push([file, ref.startsWith('#') ? id + ref : ref.includes('#') ? ref : `${ref}#main`])
  } catch (e) {
    errors.push(`${file}: ${(e as Error).message}`)
  }
}
for (const [file, ref] of refs) {
  const nsid = ref.split('#')[0]
  if (nsid.startsWith('town.dbshare.') ? !defs.has(ref) : !isValidNsid(nsid)) errors.push(`${file}: bad ref ${ref}`)
}
if (!defs.size) errors.push('no lexicons found')
if (errors.length) console.error(errors.join('\n')), (process.exitCode = 1)
else console.log(`${defs.size} lexicon defs OK`)
