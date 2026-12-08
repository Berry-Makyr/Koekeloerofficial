import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/admin-auth';
import { createAuditLog } from '@/lib/audit';
import { adminAuthErrorResponse, auditUserId } from '@/lib/admin-http';
import {
  applyPresetToDraft,
  deleteCustomTheme,
  discardDraftToPublished,
  duplicateTheme,
  getThemeStudioState,
  listThemeRevisions,
  loadLibraryThemeIntoDraft,
  publishDraft,
  renameTheme,
  saveDraftAsTheme,
  saveDraftTheme,
} from '@/lib/theme-engine-server';
import { themeContrastWarnings } from '@/lib/theme-config';

export async function GET(req: NextRequest) {
  try {
    await requireAdminAuth('STAFF');
    const { searchParams } = new URL(req.url);
    const revisionsFor = searchParams.get('revisions');
    if (revisionsFor) {
      const revisions = await listThemeRevisions(revisionsFor);
      return NextResponse.json({ revisions });
    }
    const state = await getThemeStudioState();
    const warnings = themeContrastWarnings(state.draft.config);
    return NextResponse.json({ ...state, warnings });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    console.error('Theme studio GET error:', error);
    return NextResponse.json({ error: 'Failed to load themes' }, { status: 500 });
  }
}

type ThemeAction =
  | 'save_draft'
  | 'apply_preset'
  | 'load_theme'
  | 'discard'
  | 'publish'
  | 'save_as'
  | 'save_existing'
  | 'duplicate'
  | 'rename'
  | 'delete';

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminAuth('STAFF');
    const body = await req.json();
    const action = body?.action as ThemeAction;
    const userId = auditUserId(admin.id);

    let state;
    switch (action) {
      case 'save_draft':
        state = await saveDraftTheme({
          config: body.config,
          name: body.name,
          themeId: body.themeId,
          userId,
        });
        break;
      case 'apply_preset':
        if (!body.presetId) {
          return NextResponse.json({ error: 'presetId required' }, { status: 400 });
        }
        state = await applyPresetToDraft(String(body.presetId));
        break;
      case 'load_theme':
        if (!body.themeId) {
          return NextResponse.json({ error: 'themeId required' }, { status: 400 });
        }
        state = await loadLibraryThemeIntoDraft(String(body.themeId));
        break;
      case 'discard':
        state = await discardDraftToPublished();
        break;
      case 'publish':
        state = await publishDraft(userId);
        break;
      case 'save_as':
        if (!body.name || typeof body.name !== 'string') {
          return NextResponse.json({ error: 'name required' }, { status: 400 });
        }
        state = await saveDraftAsTheme({
          name: body.name,
          description: body.description,
          userId,
          themeId: null,
        });
        break;
      case 'save_existing':
        if (!body.themeId || !body.name) {
          return NextResponse.json({ error: 'themeId and name required' }, { status: 400 });
        }
        state = await saveDraftAsTheme({
          name: body.name,
          description: body.description,
          userId,
          themeId: String(body.themeId),
        });
        break;
      case 'duplicate':
        if (!body.themeId) {
          return NextResponse.json({ error: 'themeId required' }, { status: 400 });
        }
        state = await duplicateTheme(String(body.themeId), userId);
        break;
      case 'rename':
        if (!body.themeId || !body.name) {
          return NextResponse.json({ error: 'themeId and name required' }, { status: 400 });
        }
        state = await renameTheme(String(body.themeId), String(body.name), userId);
        break;
      case 'delete':
        if (!body.themeId) {
          return NextResponse.json({ error: 'themeId required' }, { status: 400 });
        }
        state = await deleteCustomTheme(String(body.themeId));
        break;
      default:
        return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    }

    await createAuditLog({
      userId,
      action: `THEME_${String(action).toUpperCase()}`,
      entityType: 'Theme',
      entityId: state.draft.themeId || 'draft',
      newValue: {
        action,
        draftName: state.draft.name,
        publishedThemeId: state.published.themeId,
      },
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    const warnings = themeContrastWarnings(state.draft.config);
    return NextResponse.json({ ...state, warnings, message: 'OK' });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    const message = error instanceof Error ? error.message : 'Theme action failed';
    console.error('Theme studio POST error:', error);
    const status =
      message.includes('Cannot') || message.includes('not found') || message.includes('Unknown')
        ? 400
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
