import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { CreateReviewSchema } from '@/lib/validators';
import { PaymentStatus } from '@prisma/client';
import {
  checkAdminLoginRateLimit,
  recordAdminLoginFailure,
} from '@/lib/admin-rate-limit';
import { assertSameOriginMutation } from '@/lib/safe-url';

function averageRating(ratings: number[]): number {
  if (!ratings.length) return 0;
  const sum = ratings.reduce((a, b) => a + b, 0);
  return Math.round((sum / ratings.length) * 10) / 10;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get('productId')?.trim();
    const productSlug = searchParams.get('productSlug')?.trim();

    if (!productId && !productSlug) {
      return NextResponse.json(
        { error: 'productId or productSlug is required' },
        { status: 400 }
      );
    }

    const where = productId ? { productId } : { productSlug: productSlug! };

    const reviews = await prisma.review.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
      take: 100,
    });

    const ratings = reviews.map((r) => r.rating);
    const user = await getCurrentUser();
    const myReview = user ? reviews.find((r) => r.userId === user.id) || null : null;

    return NextResponse.json({
      averageRating: averageRating(ratings),
      reviewCount: reviews.length,
      hasReviewed: Boolean(myReview),
      myReviewId: myReview?.id || null,
      isAuthenticated: Boolean(user),
      reviews: reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title,
        body: r.body,
        createdAt: r.createdAt,
        author: {
          firstName: r.user.firstName,
          lastNameInitial: r.user.lastName?.charAt(0)?.toUpperCase() || '',
        },
        isMine: user ? r.userId === user.id : false,
      })),
    });
  } catch (error) {
    console.error('Reviews GET error:', error);
    return NextResponse.json({ error: 'Failed to load reviews' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!assertSameOriginMutation(req)) {
      return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
    }

    const rate = await checkAdminLoginRateLimit(req, 'reviews');
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many review attempts. Please wait and try again.' },
        {
          status: 429,
          headers: rate.retryAfterSeconds
            ? { 'Retry-After': String(rate.retryAfterSeconds) }
            : undefined,
        }
      );
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Please sign in to leave a review', code: 'AUTH_REQUIRED' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = CreateReviewSchema.parse(body);

    const product = await prisma.product.findFirst({
      where: { id: parsed.productId, isActive: true },
      select: { id: true },
    });
    if (!product) {
      await recordAdminLoginFailure(req, 'reviews');
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const purchased = await prisma.orderItem.findFirst({
      where: {
        productId: parsed.productId,
        order: {
          paymentStatus: PaymentStatus.PAID,
          OR: [{ userId: user.id }, { customerEmail: user.email.toLowerCase() }],
        },
      },
      select: { id: true },
    });
    if (!purchased) {
      await recordAdminLoginFailure(req, 'reviews');
      return NextResponse.json(
        {
          error: 'You can only review products you have purchased.',
          code: 'PURCHASE_REQUIRED',
        },
        { status: 403 }
      );
    }

    const existing = await prisma.review.findUnique({
      where: {
        productId_userId: {
          productId: parsed.productId,
          userId: user.id,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'You have already reviewed this item', code: 'ALREADY_REVIEWED' },
        { status: 409 }
      );
    }

    const review = await prisma.review.create({
      data: {
        productId: parsed.productId,
        productSlug: parsed.productSlug,
        userId: user.id,
        rating: parsed.rating,
        title: parsed.title?.trim() || null,
        body: parsed.body.trim(),
      },
      include: {
        user: {
          select: { firstName: true, lastName: true },
        },
      },
    });

    return NextResponse.json(
      {
        message: 'Review submitted',
        review: {
          id: review.id,
          rating: review.rating,
          title: review.title,
          body: review.body,
          createdAt: review.createdAt,
          author: {
            firstName: review.user.firstName,
            lastNameInitial: review.user.lastName?.charAt(0)?.toUpperCase() || '',
          },
          isMine: true,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const err = error as {
      name?: string;
      code?: string;
      errors?: Array<{ message?: string }>;
    };
    if (err?.name === 'ZodError') {
      await recordAdminLoginFailure(req, 'reviews');
      return NextResponse.json(
        { error: err.errors?.[0]?.message || 'Invalid review' },
        { status: 400 }
      );
    }
    if (err?.code === 'P2002') {
      return NextResponse.json(
        { error: 'You have already reviewed this item', code: 'ALREADY_REVIEWED' },
        { status: 409 }
      );
    }
    console.error('Reviews POST error:', error);
    return NextResponse.json({ error: 'Failed to submit review' }, { status: 500 });
  }
}
