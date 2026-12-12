import console from 'node:console'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import process from 'node:process'
import ts from 'typescript'

const graph = new Map()
const webSource = resolve('apps/web/src')
const apiSource = resolve('apps/api/src')

function inside(path, directory) {
  return path.startsWith(directory + sep)
}

function checkBoundary(from, to) {
  if (inside(from, webSource) && inside(to, apiSource)) return false
  if (inside(from, apiSource) && inside(to, webSource)) return false
  if (!inside(from, webSource) || !inside(to, webSource)) return true
  const [fromLayer, fromFeature] = from.slice(webSource.length + 1).split(sep)
  const [toLayer, toFeature] = to.slice(webSource.length + 1).split(sep)
  if (fromLayer === 'shared')
    return toLayer === 'shared' || toLayer === 'styles'
  if (fromLayer === 'features') {
    return (
      toLayer !== 'app' && (toLayer !== 'features' || fromFeature === toFeature)
    )
  }
  return true
}

for (const source of [webSource, apiSource]) {
  const configFile = resolve(source, '../tsconfig.json')
  const config = ts.readConfigFile(configFile, ts.sys.readFile)
  const { options } = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    resolve(source, '..'),
  )

  for (const entry of readdirSync(source, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile() || !/\.tsx?$/.test(entry.name)) continue
    const from = join(entry.parentPath, entry.name)
    const { importedFiles } = ts.preProcessFile(
      readFileSync(from, 'utf8'),
      true,
      true,
    )
    const dependencies = []
    for (const { fileName } of importedFiles) {
      const match = ts.resolveModuleName(
        fileName,
        from,
        options,
        ts.sys,
      ).resolvedModule
      const to = match && resolve(match.resolvedFileName)
      if (!to || (!inside(to, webSource) && !inside(to, apiSource))) continue
      if (!checkBoundary(from, to)) {
        console.error(`Disallowed import in ${from}: ${fileName}`)
        process.exitCode = 1
      }
      dependencies.push(to)
    }
    graph.set(from, dependencies)
  }
}

const visited = new Set()
const active = new Set()

function visit(file) {
  if (active.has(file)) {
    console.error(`Circular import: ${[...active, file].join(' -> ')}`)
    process.exitCode = 1
    return
  }
  if (visited.has(file)) return
  active.add(file)
  for (const dependency of graph.get(file) ?? []) visit(dependency)
  active.delete(file)
  visited.add(file)
}

for (const file of graph.keys()) visit(file)
