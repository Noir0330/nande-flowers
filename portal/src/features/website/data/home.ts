import assets from "./assets.json";

export type WebsiteImageAsset = (typeof assets)[keyof typeof assets];

export const heroSlides = [
  {
    image: assets.heroFlowers,
    position: "center center",
    alt: "Хуримын цэцгэн чимэглэлтэй танхим",
    eyebrow: "Өнгөөр илэрхийлэх сэтгэл",
    title: "Сэтгэлд үлдэх баглаа",
    href: "/collections/flowers",
    action: "Цэцэг сонгох",
  },
  {
    image: assets.heroCollection,
    position: "center center",
    alt: "Өнгөлөг цэцгийн чимэглэл",
    eyebrow: "Өөрийн өнгийг сонго",
    title: "Өнгөөрөө онцгой",
    href: "/collections/blue-collection",
    action: "Цуглуулга үзэх",
  },
  {
    image: assets.heroEvents,
    position: "center center",
    alt: "Арга хэмжээний цэцгэн чимэглэл",
    eyebrow: "Таны онцгой мөчид",
    title: "Бэлэг бүрд сэтгэл бий",
    href: "/collections/gifts",
    action: "Бэлэг сонгох",
  },
] as const;

export const collectionCards = [
  {
    image: assets.pastelBouquet,
    title: "Зөөлөн өнгийн баглаа",
    href: "/collections/pastel-collection",
    scheme: "scheme-4",
  },
  {
    image: assets.flowers,
    title: "Сарнайн баглаа",
    href: "/collections/rose-bouquets",
    scheme: "scheme-3",
  },
  {
    image: assets.flowerBasket,
    title: "Сагстай цэцэг",
    href: "/collections/flower-baskets",
    scheme: "scheme-4",
  },
] as const;

export const homeIntro = {
  eyebrow: "Жижиг баяр бүрд",
  title: "Цэцгээр илэрхийлэх сэтгэл",
  paragraphs: [
    "Хайр, талархал, баяр хүргэх мөч бүр өөрийн өнгөтэй. Nandé-ийн сарнайн баглаа, зөөлөн пастел хослол, сагстай цэцгүүдээс хэлэхийг хүссэн үгэндээ тохирох сонголтоо олоорой.",
  ],
  href: "/pages/our-story",
  action: "Nandé-ийн тухай",
} as const;

export const homeFeature = {
  image: assets.featureBasket,
  alt: "Ягаан, цагаан сарнайгаар дүүргэсэн Nandé-ийн сагстай цэцэг",
  eyebrow: "Сэтгэл шингэсэн бэлэг",
  title: "Цэцэг дүүрэн сагс",
  paragraphs: [
    "Зөөлөн ягаан, цагаан сарнай, ногоон навчны хослол. Баяр хүргэх, талархлаа илэрхийлэх, хайртай хүнээ баярлуулах мөчид зориулсан сагстай цэцгүүдээс сонгоорой.",
  ],
  href: "/collections/flower-baskets",
  action: "Сагстай цэцэг үзэх",
} as const;

export const testimonials = [
  {
    quote:
      "Цэцгийн баглаа — хэлэхийг хүссэн үгийг тань өнгө, дэлбээгээр илэрхийлэх жижигхэн захиа.",
    author: "Nandé — сэтгэлээс бэлэглэе",
  },
  {
    quote:
      "Онцгой өдрийг хүлээх хэрэггүй. Хайртай хүнийхээ энгийн өдрийг ч цэцгээр гэрэлтүүлж болно.",
    author: "Nandé — өдөр бүрийн жижиг баяр",
  },
  {
    quote: "Таны дуртай өнгө, таны мэдрэмж, таны мэндчилгээ. Бэлэг бүр өөрийн түүхтэй.",
    author: "Nandé — өөрийн өнгийг сонго",
  },
] as const;

export const footerGroups = [
  {
    title: "Мэдээлэл",
    links: [
      {
        label: "Холбоо барих",
        href: "/pages/contact-us",
      },
      {
        label: "Nandé-ийн тухай",
        href: "/pages/our-story",
      },
      {
        label: "Манай байршил",
        href: "/pages/our-locations",
      },
      {
        label: "Нийтлэл",
        href: "/blogs/news",
      },
      {
        label: "Түгээмэл асуулт",
        href: "/pages/frequently-asked-questions",
      },
    ],
  },
  {
    title: "Таны сонголт",
    links: [
      {
        label: "Хүргэлтийн мэдээлэл",
        href: "/pages/delivery-information",
      },
      {
        label: "Арчилгааны зөвлөмж",
        href: "/pages/care-guide",
      },
      {
        label: "Үйлчилгээний нөхцөл",
        href: "/pages/terms-and-conditions",
      },
      {
        label: "Нууцлалын мэдээлэл",
        href: "/pages/privacy-policy",
      },
    ],
  },
] as const;

export const announcements = [
  {
    id: "brand",
    title: "Nandé",
    text: "Хайр, талархал, баяр хүргэх мөч бүрд цэцэгтэй бэлэг.",
  },
  {
    id: "selection",
    title: "Цэцгийн сонголтууд",
    text: "220,000–450,000 ₮ үнэтэй баглаа, сагстай цэцэг, баярын чимэглэл.",
  },
  {
    id: "message",
    title: "Сэтгэлийн зурвас",
    text: "Бэлгэндээ өөрийн мэндчилгээг нэмж, онцгой мөчийг бүтээгээрэй.",
  },
] as const;
