import type { AnchorHTMLAttributes } from 'react'

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }

export function Link({ href, onClick, ...props }: LinkProps) {
  return <a href={href} onClick={onClick} {...props} />
}
