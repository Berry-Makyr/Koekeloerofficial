'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Phone, 
  Mail, 
  MapPin, 
  Clock, 
  Send, 
  Sparkles 
} from 'lucide-react';
import { PRIMARY_STORE, formatStoreAddress, formatStoreHoursLines } from '@/lib/store-info';
import { useStoreLocations } from '@/lib/use-store-locations';

export default function ContactPage() {
  const stores = useStoreLocations();
  const primary = stores[0] || PRIMARY_STORE;
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: 'General Inquiry',
    message: '',
  });
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // No contact API yet — open the user's mail client with a prefilled message
    const subject = encodeURIComponent(`[Koekeloer] ${formData.subject}`);
    const body = encodeURIComponent(
      `Name: ${formData.name}\nEmail: ${formData.email}\nPhone: ${formData.phone || 'not provided'}\n\n${formData.message}`
    );
    window.location.href = `mailto:${primary.email}?subject=${subject}&body=${body}`;
  };

  return (
    <div className="bg-sand-50/60 py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-14 space-y-3">
          <span className="text-xs uppercase tracking-[0.2em] font-semibold text-sand-600">
            Get in Touch
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-driftwood-950">
            Contact Koekeloer
          </h1>
          <p className="text-xs sm:text-sm text-driftwood-600 max-w-xl mx-auto leading-relaxed">
            Have a question about product dimensions, furniture availability, clothing sizes, or your delivery? We are here to help.
          </p>
        </div>

        {/* Form and Contact Info Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left: Contact Form */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-10 border border-sand-200 shadow-soft">
            <h2 className="font-serif text-xl font-bold text-driftwood-950 mb-4">
              Send Us a Message
            </h2>

              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <p className="text-[11px] text-driftwood-500 bg-sand-50 border border-sand-200 rounded-xl p-3">
                  This opens your email app to send us a message directly. Prefer WhatsApp? Use the
                  contact details on the right.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-driftwood-700 mb-1">Your Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Mariaan Louw"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-driftwood-700 mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      placeholder="e.g. mariaan@example.co.za"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-driftwood-700 mb-1">Phone Number</label>
                    <input
                      type="tel"
                      placeholder="e.g. 082 345 6789"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-driftwood-700 mb-1">Inquiry Topic</label>
                    <select
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      className="w-full p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                    >
                      <option value="General Inquiry">General Inquiry</option>
                      <option value="Product Availability">Product Availability / Stock</option>
                      <option value="Furniture & Decor Inquiry">Furniture &amp; Decor Inquiry</option>
                      <option value="Footwear & Boutique Sizing">Footwear &amp; Boutique Sizing</option>
                      <option value="Order & Delivery Tracking">Order & Delivery Tracking</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-driftwood-700 mb-1">Message *</label>
                  <textarea
                    required
                    rows={5}
                    placeholder="Tell us what you are looking for..."
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    className="w-full p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="bg-coastal-800 hover:bg-coastal-900 text-white font-semibold px-8 py-3.5 rounded-xl shadow-sm flex items-center gap-2 transition"
                >
                  <Send className="w-4 h-4" />
                  <span>Send Message</span>
                </button>
              </form>
          </div>

          {/* Right: Quick Direct Channels */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* WhatsApp Card */}
            <div className="bg-emerald-800 text-white rounded-3xl p-6 sm:p-8 shadow-soft space-y-4">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                <Phone className="w-5 h-5" />
              </div>
              <h3 className="font-serif text-xl font-bold">Instant WhatsApp Support</h3>
              <p className="text-xs text-emerald-100 leading-relaxed">
                Want a fast response with live photos or video walk-arounds of furniture & clothing items in our Gansbaai store?
              </p>
              <a
                href={`https://wa.me/${primary.whatsapp}?text=${encodeURIComponent("Hi Koekeloer Team! I'm reaching out via your website contact page.")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-white text-emerald-950 font-bold text-xs px-5 py-3 rounded-xl shadow-sm hover:bg-emerald-50 transition"
              >
                <Phone className="w-4 h-4 text-emerald-700" />
                <span>Chat on WhatsApp ({primary.phone})</span>
              </a>
            </div>

            {/* Main Office Info */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-sand-200 shadow-soft space-y-4 text-xs text-driftwood-700">
              <h3 className="font-serif text-base font-bold text-driftwood-950 pb-2 border-b border-sand-100">
                {primary.town} Headquarters & Flagship
              </h3>

              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-coastal-700 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-driftwood-950 block">Address:</strong>
                    <span>{formatStoreAddress(primary)}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-coastal-700 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-driftwood-950 block">Telephone:</strong>
                    <span>{primary.phone}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-coastal-700 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-driftwood-950 block">Email:</strong>
                    <span>{primary.email}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-coastal-700 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-driftwood-950 block">Operating Hours:</strong>
                    {formatStoreHoursLines(primary).map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-sand-100">
                <Link
                  href="/stores"
                  className="text-xs text-coastal-700 hover:text-coastal-950 font-semibold"
                >
                  View Gansbaai showroom details & directions →
                </Link>
              </div>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
