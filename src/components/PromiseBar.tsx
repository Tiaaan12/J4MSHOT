function PromiseBar() {
  return (
    <section className="flex flex-col gap-3 bg-[#e7e1d5] px-[8%] py-5 md:flex-row md:justify-between md:px-[12%] md:py-[22px]">
      <div className="flex items-center gap-[15px] font-mono text-[10px] uppercase tracking-[0.08em]">
        <strong className="text-[11px] text-[#e85d4a]">01</strong>
        <span>Peak-season fruit</span>
      </div>
      <div className="flex items-center gap-[15px] font-mono text-[10px] uppercase tracking-[0.08em]">
        <strong className="text-[11px] text-[#e85d4a]">02</strong>
        <span>Hand stirred in small batches</span>
      </div>
      <div className="flex items-center gap-[15px] font-mono text-[10px] uppercase tracking-[0.08em]">
        <strong className="text-[11px] text-[#e85d4a]">03</strong>
        <span>Zero funny business</span>
      </div>
    </section>
  )
}

export default PromiseBar
