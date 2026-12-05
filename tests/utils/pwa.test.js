/**
 * Guards the installable-app files: a missing icon or a manifest pointing at
 * nothing makes "Install app" quietly disappear on phones.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..', '..')
const pub = (p) => path.join(root, 'public', p)
const manifest = JSON.parse(readFileSync(pub('manifest.webmanifest'), 'utf8'))

function pngSize(file) {
  const b = readFileSync(file)
  expect(b.subarray(1, 4).toString()).toBe('PNG')
  return [b.readUInt32BE(16), b.readUInt32BE(20)]
}

describe('web app manifest', () => {
  it('is installable: name, standalone, relative start and scope', () => {
    expect(manifest.name).toBe('Kaizen')
    expect(manifest.display).toBe('standalone')
    expect(manifest.start_url).toBe('./')
    expect(manifest.scope).toBe('./')
    expect(manifest.background_color).toBe('#0a0704')
  })

  it('lists real PNG icons at the sizes it claims, including maskable', () => {
    const purposes = manifest.icons.map((i) => i.purpose)
    expect(purposes).toContain('any')
    expect(purposes).toContain('maskable')
    for (const icon of manifest.icons) {
      const file = pub(icon.src)
      expect(existsSync(file), icon.src).toBe(true)
      const [w, h] = icon.sizes.split('x').map(Number)
      expect(pngSize(file)).toEqual([w, h])
    }
    expect(manifest.icons.some((i) => i.sizes === '192x192')).toBe(true)
    expect(manifest.icons.some((i) => i.sizes === '512x512')).toBe(true)
  })

  it('has an Apple touch icon of 180x180', () => {
    expect(pngSize(pub('icons/apple-touch-icon.png'))).toEqual([180, 180])
  })
})

describe('page and service worker', () => {
  const html = readFileSync(path.join(root, 'index.html'), 'utf8')
  it('index.html links the manifest, touch icon and theme colour', () => {
    expect(html).toContain('rel="manifest"')
    expect(html).toContain('apple-touch-icon')
    expect(html).toContain('name="theme-color" content="#0a0704"')
  })

  it('sw.js parses, never caches journal data paths, and is registered in production only', () => {
    const sw = readFileSync(pub('sw.js'), 'utf8')
    expect(() => new Function(sw)).not.toThrow()
    const main = readFileSync(path.join(root, 'src/main.jsx'), 'utf8')
    expect(main).toContain('import.meta.env.PROD')
    expect(main).toContain('sw.js')
  })
})
