import type { Product } from '../types/product'
import strawberry from '../assets/strawberry.png';
import blueberries from '../assets/blueberries.png';
import cherry from '../assets/cherry.png';
import raspberry from '../assets/raspberry.png';
import cranberry from '../assets/cranberries.png';
import blackberry from '../assets/blackberries.png';
import mango from '../assets/mango.png';
import peach from '../assets/peach.png';
import apricot from '../assets/apricot.png';
import orange from '../assets/oranges.png';
import kiwi from '../assets/kiwi.png';
import pineapple from '../assets/pineapple.png';
import grape from '../assets/grape.png';
import plum from '../assets/plums.png';
import pear from '../assets/pear.png';
import apple from '../assets/apples.png';
import fig from '../assets/fig.png';
import gooseberry from '../assets/gooseberry.png';
import mulberry from '../assets/mulberries.png';
import pomegranate from '../assets/pome.png';


export const products: Product[] = [
  {
    id: 1,
    name: 'Strawberry Fields',
    description: 'Sun-ripened berries, gently cooked with a hint of vanilla.',
    price: 12,
    category: 'Berry',
    color: '#e94c61',
    image: strawberry,
    badge: 'Bestseller',
  },
  {
    id: 2,
    name: 'Blueberry Lavender',
    description: 'Plump blueberries lifted with fragrant English lavender.',
    price: 14,
    category: 'Berry',
    color: '#6e5bb6',
    image: blueberries,
    badge: 'Bestseller',
  },
  {
    id: 3,
    name: 'Peach & Thyme',
    description: 'Juicy summer peaches with a fresh, herbal finish.',
    price: 13,
    category: 'Seasonal',
    color: '#f4a45b',
    image: peach,
    badge: 'New',
  },
  {
    id: 4,
    name: 'Fig & Black Tea',
    description: 'Jammy black mission figs steeped in aromatic black tea.',
    price: 15,
    category: 'Curious',
    color: '#79526b',
    image: fig,
    badge: 'Limited',

  },

  {
    id: 5,
    name: 'Cherry Almond',
    description: 'Sweet cherries paired with the nutty flavor of almonds.',
    price: 16,
    category: 'Nutty',
    color: '#e46858',
    image: cherry,
    badge: 'New',
  },
  {
    id: 6,
    name: 'Raspberry Rose',
    description: 'Tart raspberries with a delicate hint of rosewater.',
    price: 14,
    category: 'Berry',
    color: '#d94c5e',
    image: raspberry,
    badge: 'Bestseller',
  },
  {
    id: 7,
    name: 'Cranberry Orange',
    description: 'Tangy cranberries with a bright citrus twist.',
    price: 15,
    category: 'Berry',
    color: '#e46858',
    image: cranberry,
    badge: 'New',
  },
  {
    id: 8,
    name: 'Blackberry Sage',
    description: 'Deep blackberries with a hint of earthy sage.',
    price: 13,
    category: 'Berry',
    color: '#5b445d',
    image: blackberry,
    badge: 'Limited', 
  },
  {
    id: 9,
    name: 'Mango Chili',
    description: 'Sweet tropical mangoes with a spicy kick of chili.',
    price: 14,
    category: 'Tropical',
    color: '#f4a45b',
    image: mango,
    badge: 'New',
  },
  {
    id: 10,
    name: 'Apricot Vanilla',
    description: 'Juicy apricots with a smooth, creamy vanilla finish.',
    price: 15,
    category: 'Seasonal',
    color: '#f4c27b',
    image: apricot,
    badge: 'Bestseller',
  },
  {
    id: 11,
    name: 'Kiwi Lime',
    description: 'Tart kiwis with a zesty lime twist.',
    price: 13,
    category: 'Tropical',
    color: '#7fcf4d',
    image: kiwi,
    badge: 'Limited',
  },
  {
    id: 12,
    name: 'Pineapple Coconut',
    description: 'Sweet pineapple with a creamy coconut finish.',
    price: 14,
    category: 'Tropical',
    color: '#f4d27b',
    image: pineapple,
    badge: 'New',
  },
  {
    id: 13,
    name: 'Grape & Elderflower',
    description: 'Juicy grapes with a floral elderflower note.',
    price: 15,
    category: 'Curious',
    color: '#6e5bb6',
    image: grape,
    badge: 'Bestseller',
  },
  {
    id: 14,
    name: 'Plum & Cardamom',
    description: 'Sweet plums with a warm, spicy cardamom finish.',
    price: 14,
    category: 'Curious',
    color: '#79526b',
    image: plum,
    badge: 'Limited',
  },
  {
    id: 15,
    name: 'Pear & Ginger',
    description: 'Juicy pears with a zesty ginger kick.',
    price: 13,
    category: 'Seasonal',
    color: '#f4c27b',
    image: pear,
  },
  {
    id: 16,
    name: 'Apple Cinnamon',
    description: 'Crisp apples with a warm, comforting cinnamon flavor.',
    price: 14,
    category: 'Seasonal',
    color: '#e94c61',
    image: apple,
    badge: 'Bestseller',
  },
  {
    id: 17,
    name: 'Gooseberry & Mint',
    description: 'Tart gooseberries with a refreshing mint finish.',
    price: 15,
    category: 'Curious',
    color: '#7fcf4d',
    image: gooseberry,
    badge: 'Limited',
  },{
    id: 18,
    name: 'Mulberry & Lemon',
    description: 'Sweet mulberries with a bright, citrusy lemon twist.',
    price: 14,
    category: 'Curious',
    color: '#6e5bb6',
    image: mulberry,
    badge: 'New',
  },
  {
    id: 19,
    name: 'Pomegranate & Rose',
    description: 'Tart pomegranates with a delicate rosewater finish.',
    price: 15,
    category: 'Curious',
    color: '#e94c61',
    image: pomegranate,
    badge: 'Bestseller',
  },
  {
    id: 20,
    name: 'Orange & Cardamom',
    description: 'Sweet oranges with a warm, spicy cardamom note.',
    price: 14,
    category: 'Seasonal',
    color: '#f4a45b',
    image: orange,
    badge: 'Limited',
  }
]

export const productCategories = ['All jams', 'Berry', 'Seasonal', 'Curious']
