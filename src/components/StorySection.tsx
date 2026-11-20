import Icon from './Icon'

function StorySection() {
  return (
    <section className="block min-h-[550px] bg-[#e8d8c6] md:flex" id="story">
      <div className="relative h-[330px] w-full bg-[linear-gradient(125deg,rgba(26,59,54,0.15),transparent),url('https://images.unsplash.com/photo-1559181567-c3190ca9959b?auto=format&fit=crop&w=1200&q=85')] bg-cover bg-center md:h-auto md:w-1/2">
        <div className="absolute right-[12%] top-[16%] grid size-28 rotate-[13deg] place-items-center rounded-full border border-white text-center font-mono text-[10px] leading-[1.3] text-white">
          GOOD 
          <br />
          THINGS
          <br />
          INSIDE
        </div>
      </div>
      <div className="w-full px-[9%] py-[65px] md:w-1/2 md:px-[9%] md:py-[105px]">
        <p className="mb-5 font-mono text-[10px] uppercase tracking-[0.15em]">A jar with a story</p>
        <h2 className="mb-[27px] font-serif text-[clamp(40px,4vw,58px)] leading-[0.98] tracking-[-0.05em]">
          Made slowly.
          <br />
          <em>Shared generously.</em>
        </h2>
        <p className="mb-[27px] max-w-[360px] text-sm leading-[1.8] text-[#607068]">
          We started Confiture with a neighbor&apos;s strawberry patch and a
          stubborn belief that fruit deserves better. Every jar is cooked by
          hand in our little kitchen, using ingredients you can actually
          pronounce.
        </p>
        <a className="inline-flex items-center gap-[13px] border-b border-[#e85d4a] pb-[5px] font-bold text-[13px] no-underline hover:text-[#e85d4a]" href="#story">
          Read our story <Icon name="arrow" className="size-[17px]" />
        </a>
      </div>
    </section>
  )
}

export default StorySection
