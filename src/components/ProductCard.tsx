import type { Product } from '../types/product'
import Icon from './Icon'

type ProductCardProps = {
  product: Product
  onAddToCart: (product: Product) => void
  onOpen: (product: Product) => void
}

function ProductCard({ product, onAddToCart, onOpen }: ProductCardProps) {
  return (
    <article>
      <div className="group relative grid h-[220px] place-items-center overflow-hidden transition-shadow duration-500 hover:shadow-[0_18px_50px_rgba(25,59,54,0.16)] md:h-[300px]" style={{ backgroundColor: product.color }}>
        {product.badge && <span className="absolute left-2 top-2 z-[2] whitespace-nowrap rounded-full bg-[#f7f3eb] px-2 py-1 font-mono text-[9px] uppercase tracking-wide sm:left-3 sm:top-3 sm:px-2.5 md:left-[14px] md:top-[14px]">{product.badge}</span>}
        <button onClick={() => onOpen(product)} className="absolute inset-0 z-[1] cursor-pointer border-0 bg-transparent p-0" aria-label={`View ${product.name}`} />
        <img className="pointer-events-none size-full object-cover mix-blend-multiply opacity-40 transition-transform duration-700 group-hover:scale-105" src={product.image} alt="" />
        <div className="pointer-events-none absolute bottom-[23px] z-[1] h-[150px] w-[125px] rotate-[5deg] rounded-[13px_13px_19px_19px] bg-[rgba(253,237,196,0.96)] shadow-[8px_11px_0_rgba(25,59,54,0.17)] transition-all duration-500 group-hover:-translate-y-3 group-hover:rotate-0 group-hover:scale-105">
          <div className="absolute -left-[3px] -right-[3px] -top-2 h-[18px] rounded-[5px] border border-[#aea89b] bg-[#c9c4b8]" />
          <div className="absolute left-2.5 right-2.5 top-12 bg-[#f7e9c9] px-1 py-3 text-center">
            <small className="block font-mono text-[7px] tracking-[0.08em]">J4MSHOT</small>
            <b className="mt-[7px] block font-serif text-sm">{product.name.split(' ')[0]}</b>
          </div>
        </div>
        <button
          disabled={typeof product.inventory === 'number' && product.inventory < 1}
          className="absolute bottom-2 left-2 right-2 z-[3] flex items-center justify-between border-0 bg-[#193b36] p-[9px] text-[11px] text-white transition hover:-translate-y-0.5 hover:bg-[#e85d4a] md:bottom-[-50px] md:left-2.5 md:right-2.5 md:p-3 md:group-hover:bottom-2.5 cursor-pointer disabled:cursor-not-allowed disabled:bg-[#7a847c]"
          onClick={() => onAddToCart(product)}
        >
          {typeof product.inventory === 'number' && product.inventory < 1 ? 'Sold out' : 'Add to bag'} <Icon name="arrow" className="size-[17px]" />
        </button>
      </div>
      <div className="flex gap-3 pt-[18px] md:justify-between">
        <div>
          <button onClick={() => onOpen(product)} className="mb-1.5 border-0 bg-transparent p-0 text-left font-serif text-base md:text-lg">{product.name}</button>
          <p className="m-0 max-w-[200px] text-[11px] leading-[1.5] text-[#7a847c]">{product.description}</p>
        </div>
        <strong className="whitespace-nowrap font-mono text-xs">${product.price}</strong>
      </div>
    </article>
  )
}

export default ProductCard
