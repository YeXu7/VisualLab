import type { LucideIcon } from 'lucide-react'
import type { ComponentProps } from 'react'

export function Icon({ icon: Glyph }: { icon: LucideIcon }) {
  return <Glyph size={18} strokeWidth={1.6} aria-hidden="true"/>
}

export function Tool({ icon, label, ...props }: ComponentProps<'button'> & { icon: LucideIcon; label: string }) {
  return <button type="button" title={label} aria-label={label} {...props}><Icon icon={icon}/></button>
}
export const bgNames = { dark: '深色', paper: '纸白', grid: '网格' }
