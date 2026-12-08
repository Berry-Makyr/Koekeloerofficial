import HeroSlider from '@/components/home/HeroSlider';
import CategoryGrid from '@/components/home/CategoryGrid';
import FeaturedTabs from '@/components/home/FeaturedTabs';
import BrandStorySection from '@/components/home/BrandStorySection';
import StoreLocationsPreview from '@/components/home/StoreLocationsPreview';

export default function HomePage() {
  return (
    <div className="w-full min-w-0 overflow-x-clip">
      {/* 1. Hero Carousel */}
      <HeroSlider />

      {/* 2. Beachsand-Inspired Category Grid */}
      <CategoryGrid />

      {/* 3. Featured Tabbed Product Showcase */}
      <FeaturedTabs />

      {/* 5. Our Story & Heritage Section */}
      <BrandStorySection />

      {/* 6. Western Cape Store Locations */}
      <StoreLocationsPreview />
    </div>
  );
}
