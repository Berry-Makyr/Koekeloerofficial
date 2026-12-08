'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Monitor,
  Smartphone,
  Tablet,
  RefreshCw,
  LayoutDashboard,
  Megaphone,
  Image as ImageIcon,
  BookOpen,
  Camera,
  AlignLeft,
  Save,
  RotateCcw,
  ExternalLink,
  Check,
  ChevronRight,
  Eye,
  Search,
  Palette,
} from 'lucide-react';
import { useShop } from '@/context/ShopContext';
import { HeroSlide, LookbookItem } from '@/types';
import { cn } from '@/lib/utils';
import ImagePicker from '@/components/admin/ImagePicker';
import SiteSeoEditor from '@/components/admin/SiteSeoEditor';
import ThemeEditor from '@/components/admin/ThemeEditor';

type EditorSection =
  | 'page'
  | 'announcement'
  | 'hero'
  | 'story'
  | 'lookbook'
  | 'footer'
  | 'theme'
  | 'seo';

type DeviceMode = 'desktop' | 'tablet' | 'mobile';

const SECTIONS: {
  id: EditorSection;
  label: string;
  description: string;
  icon: React.ElementType;
}[] = [
  {
    id: 'page',
    label: 'Page Overview',
    description: 'Homepage structure, flow, and quick editing',
    icon: LayoutDashboard,
  },
  {
    id: 'announcement',
    label: 'Announcement Bar',
    description: 'Top strip message visitors see first',
    icon: Megaphone,
  },
  {
    id: 'hero',
    label: 'Hero Slider',
    description: 'Homepage headline slides & imagery',
    icon: ImageIcon,
  },
  {
    id: 'story',
    label: 'Brand Story',
    description: 'About section copy & collage images',
    icon: BookOpen,
  },
  {
    id: 'lookbook',
    label: 'Lookbook Gallery',
    description: 'Instagram-style photo grid',
    icon: Camera,
  },
  {
    id: 'footer',
    label: 'Footer Bio',
    description: 'Store description under the logo',
    icon: AlignLeft,
  },
  {
    id: 'theme',
    label: 'Theme & Fonts',
    description: 'Colours, typefaces & brand look',
    icon: Palette,
  },
  {
    id: 'seo',
    label: 'SEO & Search',
    description: 'Titles, descriptions & social images',
    icon: Search,
  },
];

const DEVICE_WIDTH: Record<DeviceMode, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '390px',
};

export default function WebsiteEditor({
  onSaved,
}: {
  onSaved?: (message: string) => void;
}) {
  const {
    siteContent,
    updateSiteContent,
    publishMarketingContent,
    updateHeroSlide,
    addHeroSlide,
    deleteHeroSlide,
    updateLookbookItem,
    resetSiteContent,
  } = useShop();

  const [activeSection, setActiveSection] = useState<EditorSection>('page');
  const [device, setDevice] = useState<DeviceMode>('desktop');
  const [previewKey, setPreviewKey] = useState(0);
  const [draftSaved, setDraftSaved] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [heroIndex, setHeroIndex] = useState(0);
  const [lookbookIndex, setLookbookIndex] = useState(0);
  const [previewReady, setPreviewReady] = useState(false);

  useEffect(() => {
    setPreviewReady(true);
  }, []);

  // Local drafts — commit on Save so preview doesn't thrash on every keystroke
  const [announcement, setAnnouncement] = useState(siteContent.announcement);
  const [story, setStory] = useState(siteContent.brandStory);
  const [lookbookTitle, setLookbookTitle] = useState(siteContent.lookbookTitle);
  const [lookbookSubtitle, setLookbookSubtitle] = useState(siteContent.lookbookSubtitle);
  const [footerBio, setFooterBio] = useState(siteContent.footerBio);

  useEffect(() => {
    setAnnouncement(siteContent.announcement);
    setStory(siteContent.brandStory);
    setLookbookTitle(siteContent.lookbookTitle);
    setLookbookSubtitle(siteContent.lookbookSubtitle);
    setFooterBio(siteContent.footerBio);
  }, [siteContent]);

  const refreshPreview = useCallback(() => {
    setPreviewKey((k) => k + 1);
  }, []);

  const flashSaved = (msg: string) => {
    setDraftSaved(true);
    setPublishError(null);
    onSaved?.(msg);
    setTimeout(() => setDraftSaved(false), 2500);
    refreshPreview();
  };

  const publishLive = async (
    override: Parameters<typeof publishMarketingContent>[0],
    msg: string
  ) => {
    try {
      if (override) updateSiteContent(override);
      await publishMarketingContent(override);
      flashSaved(msg);
    } catch (e) {
      const err = e instanceof Error ? e.message : 'Failed to publish to live site';
      setPublishError(err);
      onSaved?.(err);
    }
  };

  const saveAnnouncement = () => {
    void publishLive({ announcement }, 'Announcement bar saved to the live site.');
  };

  const saveStory = () => {
    void publishLive({ brandStory: story }, 'Brand story saved to the live site.');
  };

  const saveLookbookMeta = () => {
    void publishLive(
      { lookbookTitle, lookbookSubtitle },
      'Lookbook headers saved to the live site.'
    );
  };

  const saveFooter = () => {
    void publishLive({ footerBio }, 'Footer bio saved to the live site.');
  };

  const handleResetAll = () => {
    if (
      !window.confirm(
        'Reset all website content to defaults? This cannot be undone from the editor.'
      )
    ) {
      return;
    }
    resetSiteContent();
    flashSaved('Website content reset to defaults.');
  };

  const previewSrc = useMemo(() => `/?editorPreview=${previewKey}`, [previewKey]);
  const sectionSummary = useMemo(
    () => [
      {
        id: 'announcement' as const,
        title: announcement.message || 'Top shipping / location message',
        detail: 'Thin bar above the header',
      },
      {
        id: 'hero' as const,
        title: siteContent.heroSlides[heroIndex]?.title || siteContent.heroSlides[0]?.title || 'Hero slider',
        detail: `${siteContent.heroSlides.length} slide${siteContent.heroSlides.length === 1 ? '' : 's'}`,
      },
      {
        id: 'story' as const,
        title: story.title || 'Brand story',
        detail: `${story.features?.length || 0} feature points`,
      },
      {
        id: 'lookbook' as const,
        title: lookbookTitle || 'Social lookbook',
        detail: `${siteContent.lookbookItems.length} gallery tiles`,
      },
      {
        id: 'footer' as const,
        title: 'Footer + trust signals',
        detail: 'Store details, newsletter, social links',
      },
      {
        id: 'theme' as const,
        title: `${siteContent.theme.fontDisplay} + ${siteContent.theme.fontBody}`,
        detail: 'Fonts, colours, mood, and polish',
      },
    ],
    [announcement.message, heroIndex, lookbookTitle, siteContent.heroSlides, siteContent.lookbookItems.length, siteContent.theme.fontBody, siteContent.theme.fontDisplay, story.features?.length, story.title]
  );

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-sand-200 shadow-soft p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest font-semibold text-coastal-700">
            <Eye className="w-4 h-4" />
            <span>Website Editor</span>
          </div>
          <p className="text-xs text-driftwood-600 mt-1">
            Edit homepage sections and save to the live database. Theme and SEO have their own
            publish flows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-sand-100 rounded-xl p-1 border border-sand-200">
            {(
              [
                ['desktop', Monitor],
                ['tablet', Tablet],
                ['mobile', Smartphone],
              ] as const
            ).map(([mode, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDevice(mode)}
                className={cn(
                  'p-2 rounded-lg transition',
                  device === mode
                    ? 'bg-white text-coastal-900 shadow-sm'
                    : 'text-driftwood-500 hover:text-driftwood-800'
                )}
                title={mode}
              >
                <Icon className="w-4 h-4" />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={refreshPreview}
            className="px-3 py-2 bg-sand-100 hover:bg-sand-200 text-driftwood-800 text-xs font-semibold rounded-xl border border-sand-300 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>

          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 bg-coastal-900 hover:bg-coastal-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open live site
          </a>

          <button
            type="button"
            onClick={handleResetAll}
            className="px-3 py-2 bg-white hover:bg-terracotta-50 text-terracotta-700 text-xs font-semibold rounded-xl border border-terracotta-200 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset defaults
          </button>
        </div>
      </div>

      {draftSaved && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl flex items-center gap-2 text-xs font-semibold">
          <Check className="w-4 h-4 text-emerald-600" />
          Saved and preview updated
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 min-h-[70vh]">
        {/* Section nav */}
        <aside className="xl:col-span-3 bg-white rounded-2xl border border-sand-200 shadow-soft p-3 space-y-1">
          <p className="text-[10px] uppercase tracking-wider font-bold text-sand-600 px-2 py-2">
            Homepage structure
          </p>
          {SECTIONS.map((section) => {
            const Icon = section.icon;
            const active = activeSection === section.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => setActiveSection(section.id)}
                className={cn(
                  'w-full text-left px-3 py-3 rounded-xl flex items-start gap-3 transition',
                  active
                    ? 'bg-coastal-900 text-white'
                    : 'hover:bg-sand-50 text-driftwood-800'
                )}
              >
                <Icon
                  className={cn(
                    'w-4 h-4 mt-0.5 flex-shrink-0',
                    active ? 'text-sand-200' : 'text-coastal-700'
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold">{section.label}</span>
                  <span
                    className={cn(
                      'block text-[11px] mt-0.5 leading-snug',
                      active ? 'text-sand-300' : 'text-driftwood-500'
                    )}
                  >
                    {section.description}
                  </span>
                </span>
                <ChevronRight
                  className={cn(
                    'w-3.5 h-3.5 mt-0.5',
                    active ? 'text-sand-300' : 'text-driftwood-300'
                  )}
                />
              </button>
            );
          })}
        </aside>

        {/* Live preview */}
        <div className="xl:col-span-5 bg-driftwood-900/95 rounded-2xl border border-driftwood-800 shadow-lift p-3 sm:p-4 flex flex-col min-h-[520px]">
          <div className="flex items-center justify-between mb-3 px-1">
            <span className="text-[10px] uppercase tracking-widest font-semibold text-sand-400">
              Live preview · Homepage
            </span>
            <span className="text-[10px] text-sand-500 font-mono">{DEVICE_WIDTH[device]}</span>
          </div>
          <div className="flex-1 flex justify-center bg-sand-200/20 rounded-xl overflow-hidden min-h-[480px]">
            <div
              className="bg-white h-full overflow-hidden shadow-2xl transition-all duration-300"
              style={{ width: DEVICE_WIDTH[device], maxWidth: '100%' }}
            >
              {previewReady ? (
                <iframe
                  key={previewKey}
                  title="Website preview"
                  src={previewSrc}
                  className="w-full h-full min-h-[480px] border-0 bg-white"
                  sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
                />
              ) : (
                <div className="w-full min-h-[480px] flex items-center justify-center text-xs text-driftwood-500">
                  Loading preview…
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Inspector */}
        <div className="xl:col-span-4 bg-white rounded-2xl border border-sand-200 shadow-soft p-4 sm:p-5 overflow-y-auto max-h-[80vh] space-y-5">
          <div>
            <h3 className="font-serif text-lg font-bold text-driftwood-950">
              {SECTIONS.find((s) => s.id === activeSection)?.label}
            </h3>
            <p className="text-xs text-driftwood-500 mt-1">
              Edit fields below, then save to update the live preview and storefront.
            </p>
          </div>

          {activeSection === 'page' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-coastal-200 bg-coastal-50/60 p-4">
                <p className="text-xs font-bold text-coastal-900">Homepage flow</p>
                <p className="text-[11px] text-driftwood-600 mt-1 leading-relaxed">
                  Start with the mood and headline, then move through story, social proof, and
                  footer trust signals. Use these cards like a lightweight WordPress page outline.
                </p>
              </div>

              <div className="space-y-3">
                {sectionSummary.map((section, index) => (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => setActiveSection(section.id)}
                    className="w-full text-left rounded-2xl border border-sand-200 bg-white p-4 hover:border-coastal-300 hover:bg-coastal-50/30 transition"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.22em] font-bold text-sand-600">
                          Section {index + 1}
                        </p>
                        <p className="text-sm font-bold text-driftwood-950 mt-1">{section.title}</p>
                        <p className="text-[11px] text-driftwood-500 mt-1">{section.detail}</p>
                      </div>
                      <span className="text-[11px] font-semibold text-coastal-700">Edit</span>
                    </div>
                  </button>
                ))}
              </div>

              <div className="rounded-2xl border border-sand-200 bg-sand-50 p-4 space-y-2">
                <p className="text-xs font-bold text-driftwood-900">Recommended ocean / Gansbaai direction</p>
                <ul className="text-[11px] text-driftwood-600 leading-relaxed space-y-1">
                  <li>Use a cooler ocean preset, then warm it with terracotta accents.</li>
                  <li>Lead with scenic imagery, sea-glass tones, and cleaner typography.</li>
                  <li>Keep buttons crisp and editorial rather than heavily decorative.</li>
                </ul>
              </div>
            </div>
          )}

          {activeSection === 'announcement' && (
            <div className="space-y-4">
              <Field label="Announcement message">
                <input
                  value={announcement.message}
                  onChange={(e) =>
                    setAnnouncement((prev) => ({ ...prev, message: e.target.value }))
                  }
                  className={inputClass}
                />
              </Field>
              <button type="button" onClick={saveAnnouncement} className={saveBtnClass}>
                <Save className="w-3.5 h-3.5" />
                Save announcement
              </button>
            </div>
          )}

          {activeSection === 'hero' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 flex-wrap">
                {siteContent.heroSlides.map((slide, i) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setHeroIndex(i)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-semibold border',
                      heroIndex === i
                        ? 'bg-coastal-900 text-white border-coastal-900'
                        : 'bg-sand-50 text-driftwood-700 border-sand-200'
                    )}
                  >
                    Slide {i + 1}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const nextId =
                      Math.max(0, ...siteContent.heroSlides.map((s) => s.id)) + 1;
                    const slide: HeroSlide = {
                      id: nextId,
                      title: 'New Slide',
                      subtitle: 'Gansbaai & Struisbaai',
                      tag: 'New',
                      description: '',
                      image: siteContent.heroSlides[0]?.image || '',
                      ctaText: 'Shop Now',
                      ctaLink: '/shop',
                      secondaryText: 'Our Stores',
                      secondaryLink: '/stores',
                    };
                    addHeroSlide(slide);
                    setHeroIndex(siteContent.heroSlides.length);
                    flashSaved('Hero slide added.');
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-dashed border-coastal-400 text-coastal-800"
                >
                  + Add slide
                </button>
              </div>

              {siteContent.heroSlides[heroIndex] && (
                <>
                  <ImagePicker
                    label="Slide background image"
                    value={siteContent.heroSlides[heroIndex].image}
                    onChange={async (url) => {
                      updateHeroSlide(heroIndex, { image: url });
                      const slides = [...siteContent.heroSlides];
                      if (slides[heroIndex]) {
                        slides[heroIndex] = { ...slides[heroIndex], image: url };
                      }
                      await publishLive({ heroSlides: slides }, 'Hero image saved to the live site.');
                    }}
                    aspectClassName="aspect-[16/10]"
                  />

                  {(
                    [
                      ['tag', 'Tag'],
                      ['title', 'Title'],
                      ['subtitle', 'Subtitle'],
                      ['description', 'Description'],
                      ['ctaText', 'Primary button text'],
                      ['ctaLink', 'Primary button link'],
                      ['secondaryText', 'Secondary button text'],
                      ['secondaryLink', 'Secondary button link'],
                    ] as const
                  ).map(([key, label]) => (
                    <Field key={key} label={label}>
                      {key === 'description' ? (
                        <textarea
                          value={siteContent.heroSlides[heroIndex][key] || ''}
                          onChange={(e) =>
                            updateHeroSlide(heroIndex, { [key]: e.target.value })
                          }
                          rows={3}
                          className={inputClass}
                        />
                      ) : (
                        <input
                          value={siteContent.heroSlides[heroIndex][key] || ''}
                          onChange={(e) =>
                            updateHeroSlide(heroIndex, { [key]: e.target.value })
                          }
                          className={inputClass}
                        />
                      )}
                    </Field>
                  ))}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void publishLive(undefined, 'Hero slide saved to the live site.')
                      }
                      className={saveBtnClass}
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save & refresh preview
                    </button>
                    {siteContent.heroSlides.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          deleteHeroSlide(heroIndex);
                          setHeroIndex(0);
                          flashSaved('Hero slide removed.');
                        }}
                        className="px-3 py-2.5 text-xs font-semibold rounded-xl border border-terracotta-200 text-terracotta-700 hover:bg-terracotta-50"
                      >
                        Delete slide
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {activeSection === 'story' && (
            <div className="space-y-4">
              {(
                [
                  ['tag', 'Section tag'],
                  ['title', 'Headline'],
                  ['yearsBadge', 'Years badge'],
                  ['yearsText', 'Years label'],
                  ['ctaText', 'Primary CTA'],
                  ['secondaryCtaText', 'Secondary CTA'],
                ] as const
              ).map(([key, label]) => (
                <Field key={key} label={label}>
                  <input
                    value={story[key]}
                    onChange={(e) => setStory((prev) => ({ ...prev, [key]: e.target.value }))}
                    className={inputClass}
                  />
                </Field>
              ))}
              <Field label="Paragraph 1">
                <textarea
                  value={story.paragraph1}
                  onChange={(e) =>
                    setStory((prev) => ({ ...prev, paragraph1: e.target.value }))
                  }
                  rows={4}
                  className={inputClass}
                />
              </Field>
              <Field label="Paragraph 2">
                <textarea
                  value={story.paragraph2}
                  onChange={(e) =>
                    setStory((prev) => ({ ...prev, paragraph2: e.target.value }))
                  }
                  rows={4}
                  className={inputClass}
                />
              </Field>
              {(
                [
                  ['showroom', 'Showroom image'],
                  ['art', 'Art image'],
                  ['furniture', 'Furniture image'],
                  ['boutique', 'Boutique image'],
                ] as const
              ).map(([key, label]) => (
                <ImagePicker
                  key={key}
                  label={label}
                  value={story.images[key]}
                  onChange={(url) =>
                    setStory((prev) => ({
                      ...prev,
                      images: { ...prev.images, [key]: url },
                    }))
                  }
                  aspectClassName="aspect-square"
                />
              ))}
              <button type="button" onClick={saveStory} className={saveBtnClass}>
                <Save className="w-3.5 h-3.5" />
                Save brand story
              </button>
            </div>
          )}

          {activeSection === 'lookbook' && (
            <div className="space-y-4">
              <Field label="Lookbook title">
                <input
                  value={lookbookTitle}
                  onChange={(e) => setLookbookTitle(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Lookbook subtitle">
                <input
                  value={lookbookSubtitle}
                  onChange={(e) => setLookbookSubtitle(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <button type="button" onClick={saveLookbookMeta} className={saveBtnClass}>
                <Save className="w-3.5 h-3.5" />
                Save lookbook headers
              </button>

              <div className="border-t border-sand-100 pt-4 space-y-3">
                <p className="text-xs font-bold text-driftwood-800">Gallery tiles</p>
                <div className="flex flex-wrap gap-2">
                  {siteContent.lookbookItems.map((item, i) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLookbookIndex(i)}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-[11px] font-semibold border',
                        lookbookIndex === i
                          ? 'bg-coastal-900 text-white border-coastal-900'
                          : 'bg-sand-50 border-sand-200'
                      )}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
                {siteContent.lookbookItems[lookbookIndex] && (
                  <>
                    <ImagePicker
                      label="Tile image"
                      value={siteContent.lookbookItems[lookbookIndex].image}
                      onChange={async (url) => {
                        updateLookbookItem(lookbookIndex, { image: url });
                        const items = [...siteContent.lookbookItems];
                        if (items[lookbookIndex]) {
                          items[lookbookIndex] = { ...items[lookbookIndex], image: url };
                        }
                        await publishLive(
                          { lookbookItems: items },
                          'Lookbook image saved to the live site.'
                        );
                      }}
                      aspectClassName="aspect-square"
                    />
                    {(
                      [
                        ['title', 'Title'],
                        ['tag', 'Tag'],
                        ['link', 'Link'],
                      ] as const
                    ).map(([key, label]) => (
                      <Field key={key} label={label}>
                        <input
                          value={
                            (siteContent.lookbookItems[lookbookIndex][
                              key as keyof LookbookItem
                            ] as string) || ''
                          }
                          onChange={(e) =>
                            updateLookbookItem(lookbookIndex, { [key]: e.target.value })
                          }
                          className={inputClass}
                        />
                      </Field>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        void publishLive(undefined, 'Lookbook tile saved to the live site.')
                      }
                      className={saveBtnClass}
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save & refresh preview
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {activeSection === 'footer' && (
            <div className="space-y-4">
              <Field label="Footer bio">
                <textarea
                  value={footerBio}
                  onChange={(e) => setFooterBio(e.target.value)}
                  rows={6}
                  className={inputClass}
                />
              </Field>
              <button type="button" onClick={saveFooter} className={saveBtnClass}>
                <Save className="w-3.5 h-3.5" />
                Save footer bio
              </button>
            </div>
          )}

          {activeSection === 'theme' && (
            <ThemeEditor
              onSaved={(message) => {
                onSaved?.(message);
                // Refresh iframe so preview picks up published theme CSS
                setPreviewKey((k) => k + 1);
              }}
            />
          )}

          {activeSection === 'seo' && (
            <div className="space-y-3">
              <SiteSeoEditor onSaved={() => onSaved?.('SEO settings saved to the live database')} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[11px] font-bold uppercase tracking-wider text-sand-700">
        {label}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  'w-full bg-sand-50 border border-sand-300 rounded-xl px-3 py-2.5 text-xs text-driftwood-900 focus:outline-none focus:border-coastal-700';

const saveBtnClass =
  'w-full py-2.5 bg-coastal-900 hover:bg-coastal-800 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition';
