import JAMSHOT from '../assets/jamshot.png'

function Footer() {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-6 bg-[#193b36] px-[7%] py-9 text-[#f7f3eb]">
      <a className="flex items-center gap-[9px] text-[15px] font-bold tracking-[0.14em] no-underline" href="#top">
        <img src={JAMSHOT} alt="" className="size-[30px] rounded-full border border-[#f7f3eb] object-cover" />
        <span>JAMSHOT</span>
      </a>
      <p className="order-3 m-0 w-full text-[11px] text-[#b7c0b9] md:order-none md:w-auto">Preserves for the present moment.</p>
      <span className="text-[11px] text-[#b7c0b9]">© 2026 JAMSHOT Co.</span>
    </footer>
  )
}

export default Footer
