import { useMemo } from 'react'
import { getState } from '../store.js'
import { cyberchefUrl } from '../util.js'

// #/cyberchef?input=<text> or ?clip=<id> preloads CyberChef's input via its URL hash (#input=<base64>).
export default function CyberChef({ route }) {
  const src = useMemo(() => {
    let input = route.query.input || ''
    if (route.query.clip) input = getState().clips.find((c) => c.id === Number(route.query.clip))?.content || input
    return cyberchefUrl(input)
  }, [route.query.input, route.query.clip])
  return (
    <div className="frame-page">
      <div className="frame-bar">
        <strong>CyberChef</strong>
        <span className="muted small">bundled offline copy</span>
        <span className="grow" />
        <a className="btn sm" href={src} target="_blank" rel="noreferrer">Open in new tab ↗</a>
      </div>
      <iframe key={src} className="frame" src={src} title="CyberChef" />
    </div>
  )
}
