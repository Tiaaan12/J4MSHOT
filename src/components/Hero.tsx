import Icon from './Icon'

function Hero() {
  return (
    <section className="relative block min-h-[570px] px-[8%] pb-0 pt-[60px] md:flex md:items-center md:px-[12%] md:pb-[50px] md:pt-[65px]">
      <div className="relative z-[1] w-full md:w-[49%]">
        <p className="mb-5 flex items-center gap-[7px] font-mono text-[10px] uppercase tracking-[0.15em]">
          <Icon name="leaf" className="size-[15px]" /> Fruit first. Always.
        </p>
        <h1 className="mb-7 font-serif text-[64px] font-semibold leading-[0.9] tracking-[-0.06em] md:text-[clamp(60px,7vw,100px)]">A little jar<br /><em className="text-[#e85d4a]">of happy.</em></h1>
        <p className="mb-[30px] max-w-[365px] text-[15px] leading-[1.65] text-[#50635c]">Small-batch preserves made from peak-season fruit, good mornings, and a little bit of magic.</p>
        <a href="#shop" className="inline-flex items-center gap-[30px] bg-[#e85d4a] px-5 py-[15px] text-xs font-bold text-white no-underline transition hover:-translate-y-0.5 hover:bg-[#193b36]">
          Shop the pantry <Icon name="arrow" className="size-[17px]" />
        </a>
      </div>
      <div className="relative mt-3 h-[360px] w-full origin-top scale-[0.85] md:mt-0 md:h-[460px] md:w-[51%] md:scale-100" aria-label="A selection of colorful jam jars">
        <div className="absolute right-[3%] top-7 size-[390px] rounded-full bg-[#f4c85a]" />
        <div className="absolute bottom-[38px] right-0 z-[2] text-[95px] leading-[0.5] text-[#d74942] [text-shadow:18px_15px_0_#e7ae42,-25px_11px_0_#d74942]">●</div>
        <div className="absolute bottom-[39px] left-[9%] z-[2] text-[45px] leading-[0.5] text-[#6b438f] [text-shadow:22px_10px_0_#7651a0]">●</div>
        <div className="absolute right-[11%] top-10 h-[225px] w-[210px] rotate-[13deg] rounded-[20px_20px_30px_30px] bg-[#5e80b1] shadow-[7px_12px_0_rgba(25,59,54,0.15)]">
          <div className="absolute -left-[5px] -right-[5px] -top-[13px] h-7 rounded-[7px] border border-[#b1aa9a] bg-[#d4d0c3]" />
          <div className="absolute left-[21px] right-[21px] top-[82px] z-[1] rotate-[-3deg] bg-[#f7e9c9] px-[7px] py-[15px] text-center text-[#193b36]">
            <b>BLUEBERRY</b>
            <small className="mt-[5px] block font-mono text-[7px] tracking-[0.1em]">J4MSHOT</small>
          </div>
        </div>
        <div className="absolute right-[31%] top-[175px] z-[1] h-[225px] w-[210px] rotate-[-8deg] rounded-[20px_20px_30px_30px] bg-[#e85752] shadow-[7px_12px_0_rgba(25,59,54,0.15)]">
          <div className="absolute -left-[5px] -right-[5px] -top-[13px] h-7 rounded-[7px] border border-[#b1aa9a] bg-[#d4d0c3]" />
          <div className="absolute left-[21px] right-[21px] top-[82px] z-[1] rotate-[-3deg] bg-[#f7e9c9] px-[7px] py-[15px] text-center text-[#193b36]">
            <b>STRAWBERRY</b>
            <small className="mt-[5px] block font-mono text-[7px] tracking-[0.1em]">J4MSHOT</small>
          </div>
        </div>
        <div className="absolute bottom-0 right-[3%] rotate-[-10deg] font-serif text-[23px] leading-[0.9] text-[#e85d4a]">
          made
          <br />
          with
          <br />
          love
        </div>
      </div>
    </section>
  )
}

export default Hero
