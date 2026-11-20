import type { Product } from '../types/product'
import { productCategories } from '../data/products'
import type { CategoryItem } from '../lib/api'
import ProductCard from './ProductCard'

type ShopSectionProps = {
  products: Product[]
  activeCategory: string
  onCategoryChange: (category: string) => void
  onAddToCart: (product: Product) => void
  onOpenProduct: (product: Product) => void
  categories?: CategoryItem[]
}

function ShopSection({
  products,
  activeCategory,
  onCategoryChange,
  onAddToCart,
  onOpenProduct,
  categories,
}: ShopSectionProps) {
  const navigationCategories = categories?.length
    ? ['All jams', ...categories.map((category) => category.categoryName)]
    : productCategories
  return (
    <section className="px-[6%] py-[70px] md:px-[7%] md:pb-[120px] md:pt-[105px]" id="shop">
      <div className="mb-[35px] block md:mb-[50px] md:flex md:items-end md:justify-between">
        <div>
          <p className="mb-5 font-mono text-[10px] uppercase tracking-[0.15em]">From our kitchen</p>
          <h2 className="font-serif text-[clamp(40px,4vw,58px)] leading-[0.98] tracking-[-0.05em]">Find your new favorite.</h2>
        </div>
        <p className="mt-[18px] text-[13px] leading-[1.6] text-[#64736c] md:mt-0">
          The good stuff for toast, scones,
          <br />
          and everything in between.
        </p>
      </div>
      <div className="mb-7 flex items-center justify-between gap-5 overflow-auto border-b border-[#d7d2c8] pb-[15px]">
        <div className="flex shrink-0 gap-5 whitespace-nowrap md:gap-7">
          {navigationCategories.map((category) => (
            <button
              key={category}
              className={`border-0 border-b bg-transparent px-0 pb-1 text-xs ${activeCategory === category ? 'border-[#e85d4a] text-[#193b36]' : 'border-transparent text-[#76827b]'}`}
              onClick={() => onCategoryChange(category)}
            >
              {category}
            </button>
          ))}
        </div>
        <span className="shrink-0 font-mono text-[10px] uppercase text-[#8d968d]">{products.length} flavors</span>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-[30px] md:grid-cols-4 md:gap-5">
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onAddToCart={onAddToCart}
            onOpen={onOpenProduct}
          />
        ))}
      </div>
      {products.length === 0 && <p className="py-[30px] text-[#7a847c]">No jars found. Try another flavor.</p>}
    </section>
  )
}

export default ShopSection
