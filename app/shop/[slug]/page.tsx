import { notFound } from 'next/navigation';
import ProductDetailView from '@/components/product/ProductDetailView';
import { getStorefrontProductBySlugOrId } from '@/lib/catalog-db';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getStorefrontProductBySlugOrId(slug);
  if (!product) {
    return {
      title: 'Product Details | Koekeloer Gansbaai',
      description: 'Explore artisan coastal decor, handcrafted furniture, and gifts at Koekeloer Gansbaai.',
    };
  }

  return {
    title: `${product.name} | Koekeloer Gansbaai`,
    description: product.shortDescription || product.description,
    openGraph: {
      title: product.name,
      description: product.shortDescription || product.description,
      images: product.images?.[0] ? [{ url: product.images[0] }] : [],
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getStorefrontProductBySlugOrId(slug);
  if (!product) notFound();
  return <ProductDetailView slug={slug} initialProduct={product} />;
}
