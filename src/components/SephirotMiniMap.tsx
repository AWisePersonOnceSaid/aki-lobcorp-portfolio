import { useFacility } from '../context/useFacility'
import type { DepartmentId } from '../data/portfolioData'

interface SephirotMiniMapProps {
  activeDepartment: DepartmentId
  onJump: (id: DepartmentId) => void
}

interface TreeNode {
  id: DepartmentId
  label: string
  sub: string
  color: string
  layer: 'ASIYAH' | 'BRIAH' | 'ATZILUTH'
}

const NODES: Record<DepartmentId, TreeNode> = {
  control: { id: 'control', label: 'Malkuth', sub: 'Profile', color: '#F4F39E', layer: 'ASIYAH' },
  information: {
    id: 'information',
    label: 'Yesod',
    sub: 'Pricing',
    color: '#9D7CF4',
    layer: 'ASIYAH',
  },
  safety: { id: 'safety', label: 'Netzach', sub: 'TOS', color: '#35C97B', layer: 'ASIYAH' },
  training: { id: 'training', label: 'Hod', sub: 'Order', color: '#E68430', layer: 'ASIYAH' },
  central: { id: 'central', label: 'Tiphereth', sub: 'Gallery', color: '#EAB308', layer: 'BRIAH' },
  welfare: { id: 'welfare', label: 'Chesed', sub: 'Queue', color: '#3B82F6', layer: 'BRIAH' },
  disciplinary: {
    id: 'disciplinary',
    label: 'Gebura',
    sub: 'Doodle',
    color: '#E63946',
    layer: 'BRIAH',
  },
  record: { id: 'record', label: 'Hokma', sub: 'Comments', color: '#CBD5E1', layer: 'ATZILUTH' },
  extraction: {
    id: 'extraction',
    label: 'Binah',
    sub: 'Socials',
    color: '#D4AF37',
    layer: 'ATZILUTH',
  },
}

/**
 * Sleek clickable 9-Sephirot Tree mini-map pinned along the right viewport margin
 * on wide desktop screens (`2xl:flex`) mirroring Asiyah -> Briah -> Atziluth.
 */
export function SephirotMiniMap({ activeDepartment, onJump }: SephirotMiniMapProps) {
  const { playSfx } = useFacility()

  const renderNode = (id: DepartmentId, compact = false) => {
    const node = NODES[id]
    const active = activeDepartment === id
    return (
      <button
        key={id}
        type="button"
        title={`${node.layer} // ${node.label} (${node.sub})`}
        onClick={() => {
          playSfx('click')
          onJump(id)
        }}
        className={`group flex cursor-pointer flex-col items-center rounded-xs border px-1.5 py-1 font-mono transition-all ${
          compact ? 'w-[54px]' : 'w-[86px]'
        }`}
        style={{
          borderColor: active ? node.color : `${node.color}55`,
          backgroundColor: active ? `${node.color}28` : 'rgba(10,10,10,0.88)',
          boxShadow: active ? `0 0 12px ${node.color}66` : undefined,
        }}
      >
        <span
          className="text-[9px] font-bold tracking-[0.06em] uppercase"
          style={{ color: active ? '#FFFFFF' : node.color }}
        >
          {node.label}
        </span>
        <span className="text-[8px] tracking-[0.06em] text-[#9A9975] uppercase">{node.sub}</span>
      </button>
    )
  }

  return (
    <aside
      id="sephirot-tree-minimap"
      aria-label="Sephirot Tree Quick Map"
      className="fixed top-1/2 right-3 z-30 hidden -translate-y-1/2 flex-col items-center border border-[#38382C] bg-[#0A0A0A]/90 px-2.5 py-3 backdrop-blur-xs 2xl:flex"
    >
      <div className="mb-1 font-mono text-[8px] font-bold tracking-[0.2em] text-[#F4F39E] uppercase">
        ASIYAH
      </div>
      {renderNode('control')}
      <div className="h-2 w-px bg-[#F4F39E]/60" />
      {renderNode('information')}
      <div className="relative h-3 w-[68px]">
        <div className="absolute top-0 left-1/2 h-1.5 w-px -translate-x-1/2 bg-[#9D7CF4]/70" />
        <div className="absolute top-1.5 right-2 left-2 h-px bg-[#9D7CF4]/60" />
        <div className="absolute top-1.5 left-2 h-1.5 w-px bg-[#35C97B]/80" />
        <div className="absolute top-1.5 right-2 h-1.5 w-px bg-[#E68430]/80" />
      </div>
      <div className="flex items-center gap-1.5">
        {renderNode('safety', true)}
        {renderNode('training', true)}
      </div>

      <div className="my-1 h-2.5 w-px bg-gradient-to-b from-[#35C97B]/70 to-[#2AE384]" />
      <div className="mb-1 font-mono text-[8px] font-bold tracking-[0.2em] text-[#2AE384] uppercase">
        BRIAH
      </div>
      {renderNode('central')}
      <div className="relative h-3 w-[68px]">
        <div className="absolute top-0 left-1/2 h-1.5 w-px -translate-x-1/2 bg-[#EAB308]/75" />
        <div className="absolute top-1.5 right-2 left-2 h-px bg-[#2AE384]/60" />
        <div className="absolute top-1.5 left-2 h-1.5 w-px bg-[#3B82F6]/85" />
        <div className="absolute top-1.5 right-2 h-1.5 w-px bg-[#E63946]/85" />
      </div>
      <div className="flex items-center gap-1.5">
        {renderNode('welfare', true)}
        {renderNode('disciplinary', true)}
      </div>

      <div className="my-1 h-2.5 w-px bg-gradient-to-b from-[#3B82F6]/70 to-[#E2E8F0]" />
      <div className="mb-1 font-mono text-[8px] font-bold tracking-[0.2em] text-[#E2E8F0] uppercase">
        ATZILUTH
      </div>
      {renderNode('record')}
      <div className="h-2 w-px bg-[#CBD5E1]/60" />
      {renderNode('extraction')}
    </aside>
  )
}
