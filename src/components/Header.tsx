import Icon from './Icon'
import JAMSHOT from '../assets/jamshot.png'
import { getSavedUser } from '../lib/api'

type HeaderProps = {
  cartCount: number
  menuOpen: boolean
  searchOpen: boolean
  query: string
  onOpenCart: () => void
  onQueryChange: (query: string) => void
  onToggleMenu: () => void
  onToggleSearch: () => void
}

function Header({
  cartCount,
  menuOpen,
  searchOpen,
  query,
  onOpenCart,
  onQueryChange,
  onToggleMenu,
  onToggleSearch,
}: HeaderProps) {
  const currentUser = getSavedUser()
  return (
    <>
      <header className="relative z-[3] flex h-[68px] items-center justify-between border-b border-[#d7d2c8] px-[6%] md:h-[83px] md:px-[6.7%]">
        <img
          src={JAMSHOT}
          alt="Jamshot logo"
          className="size-[52px] rounded-lg object-cover md:size-[88px]"
        />
        <button
          className="order-first border-0 bg-transparent p-1 md:hidden"
          onClick={onToggleMenu}
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
        >
          <Icon name="menu" className="size-5" />
        </button>
        <nav className={`absolute left-0 right-0 top-[68px] flex flex-col gap-0 border-b border-[#d7d2c8] bg-[#f7f3eb] ${menuOpen ? 'flex' : 'hidden'} md:static md:ml-[9%] md:flex md:flex-row md:gap-9 md:border-0 md:bg-transparent`}>
          <a className="border-b border-[#d7d2c8] px-[6%] py-[17px] text-[13px] no-underline hover:text-[#e85d4a] md:border-0 md:p-0" href="#shop">Shop all</a>
          <a className="border-b border-[#d7d2c8] px-[6%] py-[17px] text-[13px] no-underline hover:text-[#e85d4a] md:border-0 md:p-0" href="#story">Our story</a>
          <a className="px-[6%] py-[17px] text-[13px] no-underline hover:text-[#e85d4a] md:p-0" href="#gifting">Gifting</a>
          {currentUser ? (
            <>
              {currentUser.role === 'admin' ? (
                <a className="px-[6%] py-[17px] text-[13px] font-bold text-[#e85d4a] no-underline md:p-0" href="/admin">Seller dashboard</a>
              ) : (
                <a className="px-[6%] py-[17px] text-[13px] no-underline hover:text-[#e85d4a] md:p-0" href="/account">My account & orders</a>
              )}
            </>
          ) : (
            <>
              <a className="px-[6%] py-[17px] text-[13px] no-underline hover:text-[#e85d4a] md:p-0" href="/login">Log in</a>
              <a className="px-[6%] py-[17px] text-[13px] no-underline hover:text-[#e85d4a] md:p-0" href="/signup">Sign up</a>
            </>
          )}
        </nav>
        <div className="flex items-center gap-5">
          <button
            className="border-0 bg-transparent p-1"
            onClick={onToggleSearch}
            aria-label="Search"
          >
            <Icon name="search" className="size-5" />
          </button>
          <button
            className="flex items-center gap-[5px] border-0 bg-transparent p-1 text-xs"
            onClick={onOpenCart}
            aria-label={`Shopping bag with ${cartCount} items`}
          >
            <Icon name="bag" className="size-5" />
            <span className="grid size-[17px] place-items-center rounded-full bg-[#e85d4a] text-[10px] text-white">{cartCount}</span>
          </button>
        </div>
      </header>
      {searchOpen && (
        <div className="flex items-center gap-[13px] border-b border-[#d7d2c8] bg-white px-[6.7%] py-[13px]">
          <Icon name="search" className="size-5" />
          <input
            autoFocus
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            className="flex-1 border-0 bg-transparent text-sm outline-0"
            placeholder="Search our pantry..."
          />
          <button className="border-0 bg-transparent p-1" onClick={onToggleSearch} aria-label="Close search">
            <Icon name="close" className="size-5" />
          </button>
        </div>
      )}
    </>
  )
}

export default Header
