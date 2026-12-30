import React from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, Layers3, ScanLine, Shapes } from 'lucide-react';
import { Link } from 'react-router-dom';

const products = [
  {
    number: '01',
    title: 'Packaging labels',
    description: 'Labels designed for bottles, jars and everyday packaging.',
    href: 'https://www.djblabel.com/products/category/bottle-labels/',
    icon: Layers3,
  },
  {
    number: '02',
    title: 'Custom stickers',
    description: 'Shapes and finishes tailored to your product and brand.',
    href: 'https://www.djblabel.com/products/category/custom-stickers/',
    icon: Shapes,
  },
  {
    number: '03',
    title: 'Security labels',
    description: 'Specialist labels for identification and brand protection.',
    href: 'https://www.djblabel.com/products/category/custom-holographic-security-labels/',
    icon: ScanLine,
  },
];

const Home: React.FC = () => (
  <div className="bg-white text-slate-950">
    <a className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-4" href="#main">
      Skip to content
    </a>
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 px-6 py-6 lg:px-10">
        <Link className="text-xl font-black tracking-tight" to="/" aria-label="DJB Label home">
          DJB<span className="text-rose-700">.</span> LABEL
        </Link>
        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-semibold">
          <a className="hover:text-rose-700" href="#products">Products</a>
          <a className="hover:text-rose-700" href="#approach">Our approach</a>
          <a className="inline-flex items-center gap-2 text-rose-700" href="https://www.djblabel.com/contact/">
            Contact <ArrowUpRight aria-hidden="true" size={16} />
          </a>
        </nav>
      </div>
    </header>

    <main id="main">
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div aria-hidden="true" className="absolute inset-y-0 right-0 hidden w-1/2 overflow-hidden lg:block">
          <div className="absolute -right-36 -top-32 h-[42rem] w-[42rem] rounded-full border-[5rem] border-white/5" />
          <div className="absolute right-8 top-12 h-80 w-80 rotate-12 rounded-[3rem] border border-white/20 bg-white/5" />
          <div className="absolute bottom-0 right-1/3 h-2/3 w-px rotate-12 bg-rose-500/60" />
        </div>
        <div className="relative mx-auto max-w-7xl px-6 py-24 md:py-32 lg:px-10 lg:py-40">
          <p className="mb-6 text-xs font-bold uppercase tracking-[0.22em] text-rose-300">
            Custom label manufacturing
          </p>
          <h1 className="max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight md:text-7xl">
            Labels made for the products you create.
          </h1>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-slate-300">
            From packaging labels to specialist stickers, DJB Label helps bring
            your product specifications to life.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <a className="inline-flex min-h-12 items-center gap-4 bg-rose-700 px-6 py-3 font-semibold text-white hover:bg-rose-800"
              href="https://www.djblabel.com/quote/">
              Request a quote <ArrowUpRight aria-hidden="true" size={18} />
            </a>
            <a className="inline-flex min-h-12 items-center gap-3 px-2 py-3 font-semibold text-white hover:text-rose-300"
              href="#products">
              Explore products <ArrowDown aria-hidden="true" size={18} />
            </a>
          </div>
        </div>
      </section>

      <section id="products" className="mx-auto max-w-7xl px-6 py-20 md:py-28 lg:px-10">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-rose-700">What we make</p>
            <h2 className="max-w-2xl text-4xl font-semibold tracking-tight md:text-5xl">
              A label for every application.
            </h2>
          </div>
          <a className="inline-flex items-center gap-2 font-semibold text-rose-700 hover:text-rose-900"
            href="https://www.djblabel.com/products/">
            All products on our current website <ArrowUpRight aria-hidden="true" size={17} />
          </a>
        </div>
        <div className="grid gap-px border border-slate-200 bg-slate-200 md:grid-cols-3">
          {products.map(({ number, title, description, href, icon: Icon }) => (
            <a className="group flex min-h-72 flex-col bg-white p-8 transition-colors hover:bg-slate-50"
              href={href} key={number}>
              <div className="flex items-start justify-between gap-4">
                <Icon aria-hidden="true" className="text-rose-700" size={36} strokeWidth={1.4} />
                <span className="text-sm font-semibold text-slate-400">{number}</span>
              </div>
              <h3 className="mt-auto pt-12 text-2xl font-semibold tracking-tight">{title}</h3>
              <p className="mt-3 leading-relaxed text-slate-600">{description}</p>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-rose-700">
                View on current website <ArrowUpRight aria-hidden="true" size={16} />
              </span>
            </a>
          ))}
        </div>
      </section>

      <section id="approach" className="bg-slate-100">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-20 md:grid-cols-2 md:py-28 lg:px-10">
          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-rose-700">Working together</p>
            <h2 className="max-w-lg text-4xl font-semibold tracking-tight md:text-5xl">
              Your product. Your specifications.
            </h2>
          </div>
          <div className="max-w-lg md:pt-8">
            <p className="text-lg leading-relaxed text-slate-700">
              Share your label dimensions, artwork, quantity and application.
              Our team can help you review materials and production options.
            </p>
            <a className="mt-8 inline-flex items-center gap-3 border-b-2 border-rose-700 pb-2 font-semibold text-rose-700"
              href="https://www.djblabel.com/contact/">
              Contact us on our current website <ArrowRight aria-hidden="true" size={18} />
            </a>
          </div>
        </div>
      </section>
    </main>

    <footer className="bg-slate-950 text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 px-6 py-10 lg:px-10">
        <span className="text-lg font-black tracking-tight">DJB<span className="text-rose-400">.</span> LABEL</span>
        <p className="text-sm text-slate-300">Custom labels and stickers, made for your products.</p>
      </div>
    </footer>
  </div>
);

export default Home;
