import type { Product } from '../types/product'
import Icon from './Icon'
import { useEffect, useState } from 'react'
import { getProductReviews, type ReviewItem } from '../lib/api'

type ProductDetailsProps = {
  product: Product
  onClose: () => void
  onAddToCart: (product: Product) => void
}

function ProductDetails({ product, onClose, onAddToCart }: ProductDetailsProps) {
  const [reviews, setReviews] = useState<ReviewItem[]>([])
  const [averageRating, setAverageRating] = useState(0)
  const [reviewCount, setReviewCount] = useState(0)
  useEffect(() => {
    if (typeof product.id !== 'string' || product.id.length !== 24) return
    getProductReviews(product.id).then((result) => {
      setReviews(result.reviews)
      setAverageRating(result.averageRating)
      setReviewCount(result.reviewCount)
    }).catch(() => undefined)
  }, [product.id])

  return (
    <div className="fixed inset-0 z-20 grid place-items-center bg-[#193b36]/60 p-4" role="dialog" aria-modal="true" aria-label={`${product.name} details`}>
      <div className="relative grid max-h-[90vh] w-full max-w-3xl overflow-auto bg-[#f7f3eb] md:grid-cols-2">
        <button onClick={onClose} className="absolute right-4 top-4 z-10 rounded-full bg-[#f7f3eb] p-2" aria-label="Close product details">
          <Icon name="close" className="size-5" />
        </button>
        <div className="grid min-h-[330px] place-items-center p-8" style={{ backgroundColor: product.color }}>
          <img src={product.image} alt="" className="max-h-[270px] w-full object-contain mix-blend-multiply" />
        </div>
        <div className="p-8 md:p-10">
          <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#e85d4a]">{product.category} jam</p>
          <h2 className="mt-3 font-serif text-4xl leading-none">{product.name}</h2>
          <p className="mt-5 text-sm leading-7 text-[#64736c]">{product.description}</p>
          <p className="mt-7 font-mono text-xl">${product.price.toFixed(2)}</p>
          <button onClick={() => onAddToCart(product)} className="mt-7 flex w-full items-center justify-between bg-[#193b36] p-4 text-left text-sm font-bold text-white transition hover:bg-[#e85d4a]">
            Add to bag <Icon name="arrow" className="size-5" />
          </button>
          <p className="mt-4 text-center text-xs text-[#7a847c]">Checkout available with cash on delivery or demo card/PayPal status.</p>
          <div className="mt-6 border-t border-[#d7d2c8] pt-5">
            <p className="text-sm font-bold">Reviews: {averageRating.toFixed(1)} / 5 ({reviewCount})</p>
            {reviews.slice(0, 3).map((review) => <p key={review._id} className="mt-2 text-xs leading-5 text-[#64736c]"><strong>{review.rating}/5</strong> {review.comment}</p>)}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ProductDetails
