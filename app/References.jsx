import React from 'react'
import { ChevronRight } from 'lucide-react'
import { clock } from './library'
import './references.css'

export function References({ tracks, Cover, onOpen }) {
  return (
    <div className="catalogReferences">
      {tracks.map((track) => (
        <button className="catalogReference" type="button" key={track.id} onClick={() => onOpen(track)}>
          <Cover item={track} />
          <span className="info">
            <b>{track.title}</b>
            <small>{[track.artist, track.album].filter(Boolean).join(' · ')}</small>
          </span>
          {track.seconds > 0 && <span className="referenceLength">{clock(track.seconds)}</span>}
          <ChevronRight aria-hidden="true" />
        </button>
      ))}
    </div>
  )
}
