-- ============================================================================
-- AKI SATO // LOBOTOMY CORP PORTFOLIO — SUPABASE SCHEMA, RLS, STORAGE & SEED
-- Paste this entire file into Supabase Dashboard -> SQL Editor -> Run
-- Safe to run on a fresh project (idempotent table, policy, bucket & seed setup)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

-- Single-row global settings (profile, live commission status, TOS & socials)
create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  artist_name text not null default 'Aki Sato',
  bio text not null default '',
  commission_status text not null default 'OPEN'
    check (commission_status in ('OPEN', 'WAITLIST', 'CLOSED')),
  status_note text not null default '',
  payment_methods jsonb not null default '[]'::jsonb,
  will_draw jsonb not null default '[]'::jsonb,
  wont_draw jsonb not null default '[]'::jsonb,
  tos_rules jsonb not null default '[]'::jsonb,
  socials jsonb not null default '[]'::jsonb,
  commission_slots jsonb not null default '[
    {"slot":1,"label":"Slot 1","status":"OPEN","note":"Available — DM on Discord!"},
    {"slot":2,"label":"Slot 2","status":"OPEN","note":"Available — DM on Discord!"},
    {"slot":3,"label":"Slot 3","status":"OPEN","note":"Available — DM on Discord!"}
  ]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Safe migration if site_settings already exists
alter table public.site_settings
  add column if not exists commission_slots jsonb not null default '[
    {"slot":1,"label":"Slot 1","status":"OPEN","note":"Available — DM on Discord!"},
    {"slot":2,"label":"Slot 2","status":"OPEN","note":"Available — DM on Discord!"},
    {"slot":3,"label":"Slot 3","status":"OPEN","note":"Available — DM on Discord!"}
  ]'::jsonb;

alter table public.site_settings
  add column if not exists gallery_categories jsonb not null default '["Chibi", "Sketches", "Animation", "3D"]'::jsonb;

alter table public.site_settings
  add column if not exists audio_mix jsonb not null default '{
    "master": 0.35,
    "bgm_neutral": 0.55,
    "bgm_warning": 0.55,
    "ui_clicks": 0.85,
    "sfx_hover": 0.65,
    "sfx_click": 0.85,
    "sfx_glass": 0.65,
    "sfx_warning_click": 0.70,
    "sfx_all_die": 0.60,
    "sfx_dont_touch_me": 0.25,
    "sfx_tv_static": 0.35,
    "angela_voice_pitch_shift": -1.5,
    "angela_voice_intonation": 0.0,
    "angela_voice_variation": 0.35,
    "angela_voice_vol": 0.65,
    "angela_voice_tone": "formant",
    "laverne_voice_pitch_shift": 3.5,
    "laverne_voice_intonation": 0.0,
    "laverne_voice_variation": 0.85,
    "laverne_voice_vol": 0.70,
    "laverne_voice_tone": "raspy_gremlin"
  }'::jsonb;

-- Commission pricing tiers (ZAYIN / TETH / HE / WAW / ALEPH Containment Units)
create table if not exists public.pricing_tiers (
  id text primary key default gen_random_uuid()::text,
  risk_level text not null check (risk_level in ('ZAYIN', 'TETH', 'HE', 'WAW', 'ALEPH')),
  title text not null,
  description text not null default '',
  price_lines jsonb not null default '[]'::jsonb,
  background_note text not null default '',
  example_image_url text,
  is_locked boolean not null default false,
  sort_order integer not null default 0
);

-- Safe migration if pricing_tiers already exists
alter table public.pricing_tiers
  add column if not exists example_image_url text;

-- Uploaded portfolio gallery artworks (Security Team Specimen Archive)
create table if not exists public.artworks (
  id text primary key default gen_random_uuid()::text,
  title text not null,
  category text not null default 'Chibi',
  image_url text not null,
  risk_level text not null default 'HE'
    check (risk_level in ('ZAYIN', 'TETH', 'HE', 'WAW', 'ALEPH')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- Angela & Laverne interactive dialogue lines
create table if not exists public.dialogues (
  id text primary key default gen_random_uuid()::text,
  speaker text not null check (speaker in ('angela', 'laverne')),
  trigger_type text not null
    check (trigger_type in ('WELCOME_BRIEFING', 'IDLE', 'DRAGGED', 'WORK', 'SUPPRESS')),
  text text not null,
  sort_order integer not null default 0
);

-- Helpful ordering indexes
create index if not exists idx_pricing_tiers_sort on public.pricing_tiers (sort_order);
create index if not exists idx_artworks_sort on public.artworks (sort_order, created_at desc);
create index if not exists idx_dialogues_speaker_trigger on public.dialogues (speaker, trigger_type, sort_order);

-- Auto-bump site_settings.updated_at on update
create or replace function public.touch_site_settings_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_site_settings_updated_at on public.site_settings;
create trigger trg_site_settings_updated_at
  before update on public.site_settings
  for each row execute function public.touch_site_settings_updated_at();

-- ----------------------------------------------------------------------------
-- 2. ROW LEVEL SECURITY (Public SELECT; Authenticated-Only INSERT/UPDATE/DELETE)
-- ----------------------------------------------------------------------------

alter table public.site_settings enable row level security;
alter table public.pricing_tiers enable row level security;
alter table public.artworks enable row level security;
alter table public.dialogues enable row level security;

-- site_settings policies
drop policy if exists "Public can read site_settings" on public.site_settings;
create policy "Public can read site_settings"
  on public.site_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated can insert site_settings" on public.site_settings;
create policy "Authenticated can insert site_settings"
  on public.site_settings for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated can update site_settings" on public.site_settings;
create policy "Authenticated can update site_settings"
  on public.site_settings for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated can delete site_settings" on public.site_settings;
create policy "Authenticated can delete site_settings"
  on public.site_settings for delete
  to authenticated
  using (true);

-- pricing_tiers policies
drop policy if exists "Public can read pricing_tiers" on public.pricing_tiers;
create policy "Public can read pricing_tiers"
  on public.pricing_tiers for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated can insert pricing_tiers" on public.pricing_tiers;
create policy "Authenticated can insert pricing_tiers"
  on public.pricing_tiers for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated can update pricing_tiers" on public.pricing_tiers;
create policy "Authenticated can update pricing_tiers"
  on public.pricing_tiers for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated can delete pricing_tiers" on public.pricing_tiers;
create policy "Authenticated can delete pricing_tiers"
  on public.pricing_tiers for delete
  to authenticated
  using (true);

-- artworks policies
drop policy if exists "Public can read artworks" on public.artworks;
create policy "Public can read artworks"
  on public.artworks for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated can insert artworks" on public.artworks;
create policy "Authenticated can insert artworks"
  on public.artworks for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated can update artworks" on public.artworks;
create policy "Authenticated can update artworks"
  on public.artworks for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated can delete artworks" on public.artworks;
create policy "Authenticated can delete artworks"
  on public.artworks for delete
  to authenticated
  using (true);

-- dialogues policies
drop policy if exists "Public can read dialogues" on public.dialogues;
create policy "Public can read dialogues"
  on public.dialogues for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated can insert dialogues" on public.dialogues;
create policy "Authenticated can insert dialogues"
  on public.dialogues for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated can update dialogues" on public.dialogues;
create policy "Authenticated can update dialogues"
  on public.dialogues for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated can delete dialogues" on public.dialogues;
create policy "Authenticated can delete dialogues"
  on public.dialogues for delete
  to authenticated
  using (true);

-- ----------------------------------------------------------------------------
-- 3. STORAGE BUCKET (`portfolio-art`) — Public Read, Authenticated Upload/Delete
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('portfolio-art', 'portfolio-art', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can view portfolio-art" on storage.objects;
create policy "Public can view portfolio-art"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'portfolio-art');

drop policy if exists "Authenticated can upload portfolio-art" on storage.objects;
create policy "Authenticated can upload portfolio-art"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'portfolio-art');

drop policy if exists "Authenticated can update portfolio-art" on storage.objects;
create policy "Authenticated can update portfolio-art"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'portfolio-art')
  with check (bucket_id = 'portfolio-art');

drop policy if exists "Authenticated can delete portfolio-art" on storage.objects;
create policy "Authenticated can delete portfolio-art"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'portfolio-art');

-- ----------------------------------------------------------------------------
-- 4. INITIAL SEED DATA (Aki Sato Live Profile, Tiers, TOS, Socials & Dialogues)
-- ----------------------------------------------------------------------------

insert into public.site_settings (
  id,
  artist_name,
  bio,
  commission_status,
  status_note,
  payment_methods,
  will_draw,
  wont_draw,
  tos_rules,
  socials
)
values (
  1,
  'Aki Sato',
  'Yo! I''m Aki, I can do 2D - 3D artworks and animation. But I''m better at 2D stuff than 3D, I''m still working on it! English isn''t my first language, I might be a bit awkward!',
  'OPEN',
  'DM me on Discord if you''re interested!',
  '[
    "Robux (Gamepass — cover 30% Roblox tax or adjust as agreed)",
    "Discord Nitro (Nitro Basic / Nitro Boost)"
  ]'::jsonb,
  '[
    "OCs, fanart, casual outfits, simple props, etc."
  ]'::jsonb,
  '[
    "Overly detailed or heavily ornate character designs (e.g., Hoyoverse, Wuthering Waves, Silver Palace style).",
    "NSFW / heavy gore / hateful content.",
    "Complex backgrounds (all chibi tiers are no-background)."
  ]'::jsonb,
  '[
    {
      "number": 1,
      "title": "Payment",
      "detail": "Robux or Discord Nitro only. Payment is sent after the rough sketch is approved (before lineart/coloring/tweening starts)."
    },
    {
      "number": 2,
      "title": "Revisions",
      "detail": "Up to 2 free small changes during the sketch phase. Major changes after coloring/rigging starts may cost extra."
    },
    {
      "number": 3,
      "title": "Turnaround Time",
      "detail": "Usually a few days to 2 weeks depending on school/life (I''ll keep you updated!)."
    },
    {
      "number": 4,
      "title": "Usage",
      "detail": "Commissions are for personal use only (profile pics, banners, streams with credit). Please credit \"Sxtx_Sat0\". Do not use my art for AI training or NFTs."
    },
    {
      "number": 5,
      "title": "Rights",
      "detail": "I have the right to politely decline a request if it''s outside my comfort zone. No refunds once coloring or animation has begun."
    }
  ]'::jsonb,
  '[
    {
      "id": "social-discord",
      "platform": "Discord",
      "handle": "afraid_tostart",
      "url": null,
      "copyValue": "afraid_tostart",
      "badge": "Most Active — DM to Order",
      "note": "Send a friend request or DM directly to open a commission Work Order.",
      "accent": "#5865F2"
    },
    {
      "id": "social-x",
      "platform": "X (Twitter)",
      "handle": "@Sxtx_Sat0",
      "url": "https://x.com/Sxtx_Sat0",
      "note": "Artwork drops, WIPs, and credit tag (@Sxtx_Sat0).",
      "accent": "#F4F39E"
    },
    {
      "id": "social-tiktok",
      "platform": "TikTok",
      "handle": "@heuhue_.",
      "url": "https://www.tiktok.com/@heuhue_.",
      "note": "Speedpaints, tweening loops, and animation clips.",
      "accent": "#E63946"
    },
    {
      "id": "social-facebook",
      "platform": "Facebook",
      "handle": "akiakasato",
      "url": "https://www.facebook.com/akiakasato",
      "note": "Portfolio posts and community updates.",
      "accent": "#38A8F5"
    }
  ]'::jsonb
)
on conflict (id) do nothing;

-- Seed 5 Commission Pricing Tiers (ZAYIN -> ALEPH)
insert into public.pricing_tiers (
  id, risk_level, title, description, price_lines, background_note, is_locked, sort_order
)
values
  (
    'tier-zayin',
    'ZAYIN',
    'Bust-Up Sketch',
    'Clean bust-up sketch of your character.',
    '[{"label": "Bust-Up Sketch", "price": "100 Robux (or ask!)"}]'::jsonb,
    'None / Simple flat color',
    false,
    0
  ),
  (
    'tier-teth',
    'TETH',
    'Mini Chibi',
    'Super simplified, cute mini chibi.',
    '[{"label": "Mini Chibi", "price": "50 Robux or Discord Nitro Basic"}]'::jsonb,
    'Transparent / None',
    false,
    1
  ),
  (
    'tier-he',
    'HE',
    'Full-Body Chibi',
    'Full-body chibi character illustration with three finish tiers from clean lineart to full shading.',
    '[
      {"label": "Lineart", "price": "100 Robux"},
      {"label": "Base Color", "price": "200 Robux (or Nitro Basic)"},
      {"label": "Full Color", "price": "250 Robux (or Nitro Boost)"}
    ]'::jsonb,
    'None / Transparent PNG',
    false,
    2
  ),
  (
    'tier-waw',
    'WAW',
    'Full-Body Chibi Tweening Animation',
    'Rigged/tweened looping animation of a full-body chibi (idle, wave, bounce, etc.).',
    '[{"label": "Looping Chibi Tween", "price": "800–1,500+ Robux (or Nitro Boost — depends on complexity)"}]'::jsonb,
    'None / Transparent GIF or MP4',
    false,
    3
  ),
  (
    'tier-aleph',
    'ALEPH',
    '??? (CLASSIFIED)',
    'Future 3D / Special Requests — currently locked while Aki levels up 3D skills!',
    '[{"label": "Status", "price": "LOCKED — In Research & Development"}]'::jsonb,
    'CLASSIFIED',
    true,
    4
  )
on conflict (id) do nothing;

-- Seed Angela & Laverne Dialogues
-- Tip: Use {{STATUS}} in Angela lines to auto-insert the live OPEN / WAITLIST / CLOSED status!
insert into public.dialogues (id, speaker, trigger_type, text, sort_order)
values
  -- Angela Welcome Briefing
  (
    'dlg-angela-welcome-1',
    'angela',
    'WELCOME_BRIEFING',
    'Welcome, Manager. You have arrived at Aki Sato''s Portfolio Facility.',
    0
  ),
  (
    'dlg-angela-welcome-2',
    'angela',
    'WELCOME_BRIEFING',
    'Commission Containment Status is currently {{STATUS}}. Please review the Information Team''s Terms of Service before initiating any Work orders.',
    1
  ),
  (
    'dlg-angela-welcome-3',
    'angela',
    'WELCOME_BRIEFING',
    'If you wish to proceed, contact Agent Aki via Discord (afraid_tostart). Also, please ignore Agent Laverne if she offers you... "blessed sap."',
    2
  ),

  -- Laverne IDLE / CLICK lines
  (
    'dlg-laverne-idle-1',
    'laverne',
    'IDLE',
    'Psst. Hey, Manager. Want a sip? Found a fresh bottle behind the Information Team terminal.',
    0
  ),
  (
    'dlg-laverne-idle-2',
    'laverne',
    'IDLE',
    'Heheh... you look stressed. Ever tried the Parasite Tree''s sap? Totally legal. Probably. Don''t tell Angela.',
    1
  ),
  (
    'dlg-laverne-idle-3',
    'laverne',
    'IDLE',
    'Yo! Aki''s prices are way too cheap—buy a chibi before they realize and raise ''em!',
    2
  ),
  (
    'dlg-laverne-idle-4',
    'laverne',
    'IDLE',
    '*squints slit eyes* ...You didn''t see me hiding a flask in my cloak, alright?',
    3
  ),
  (
    'dlg-laverne-idle-5',
    'laverne',
    'IDLE',
    'One blessing from the Tree, one commission from Aki. Best deal in the whole facility, trust me.',
    4
  ),

  -- Laverne DRAGGED lines
  (
    'dlg-laverne-drag-1',
    'laverne',
    'DRAGGED',
    'HEY! WATCH THE FLASK!! Put me down or I''m biting your cursor!',
    0
  ),
  (
    'dlg-laverne-drag-2',
    'laverne',
    'DRAGGED',
    'WHOA—haha, okay, spin me faster! Wait, no, I''m gonna spill my drink—!',
    1
  ),
  (
    'dlg-laverne-drag-3',
    'laverne',
    'DRAGGED',
    '*hisses with sharp teeth* Unhand me, Manager, I''ve got Tree business to attend to!',
    2
  ),

  -- Laverne WORK lines
  (
    'dlg-laverne-work-1',
    'laverne',
    'WORK',
    'Ugh, fine, I''ll log the PE-Boxes. Just lemme take one quick swig first...',
    0
  ),
  (
    'dlg-laverne-work-2',
    'laverne',
    'WORK',
    'Clocking in, clocking out—boom, file unlocked! Now let me go check on the Tree!',
    1
  ),

  -- Laverne SUPPRESS / ATTACK lines
  (
    'dlg-laverne-suppress-1',
    'laverne',
    'SUPPRESS',
    'HEHEH! FINALLY! Let''s see how fast this Ordeal bleeds!',
    0
  ),
  (
    'dlg-laverne-suppress-2',
    'laverne',
    'SUPPRESS',
    'Nobody interrupts my drinking break!! *unsheathes weapon*',
    1
  ),
  (
    'dlg-laverne-suppress-3',
    'laverne',
    'SUPPRESS',
    'Back off! Only I get to cause chaos on this screen!',
    2
  )
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 5. WELFARE TEAM: PUBLIC FEEDBACK BULLETIN & PRIVATE ANONYMOUS DOODLE DROP
-- ----------------------------------------------------------------------------

create table if not exists public.bulletin_comments (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.bulletin_comments(id) on delete cascade,
  username text not null,
  message text not null,
  image_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_bulletin_comments_created on public.bulletin_comments (created_at desc);
create index if not exists idx_bulletin_comments_parent on public.bulletin_comments (parent_id);

alter table public.bulletin_comments enable row level security;

drop policy if exists "Public can read bulletin_comments" on public.bulletin_comments;
create policy "Public can read bulletin_comments"
  on public.bulletin_comments for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can post bulletin_comments" on public.bulletin_comments;
create policy "Public can post bulletin_comments"
  on public.bulletin_comments for insert
  to anon, authenticated
  with check (char_length(username) between 1 and 40 and char_length(message) between 1 and 600);

drop policy if exists "Authenticated can delete bulletin_comments" on public.bulletin_comments;
create policy "Authenticated can delete bulletin_comments"
  on public.bulletin_comments for delete
  to authenticated
  using (true);

create table if not exists public.doodle_submissions (
  id uuid primary key default gen_random_uuid(),
  sender_name text not null default 'Anonymous',
  image_data text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_doodle_submissions_created on public.doodle_submissions (created_at desc);

alter table public.doodle_submissions enable row level security;

drop policy if exists "Public can submit anonymous doodles" on public.doodle_submissions;
create policy "Public can submit anonymous doodles"
  on public.doodle_submissions for insert
  to anon, authenticated
  with check (char_length(image_data) > 0);

drop policy if exists "Authenticated can view private doodles" on public.doodle_submissions;
create policy "Authenticated can view private doodles"
  on public.doodle_submissions for select
  to authenticated
  using (true);

drop policy if exists "Authenticated can delete private doodles" on public.doodle_submissions;
create policy "Authenticated can delete private doodles"
  on public.doodle_submissions for delete
  to authenticated
  using (true);

insert into storage.buckets (id, name, public)
values ('comment-media', 'comment-media', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can view comment-media" on storage.objects;
create policy "Public can view comment-media"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'comment-media');

drop policy if exists "Public can upload comment-media" on storage.objects;
create policy "Public can upload comment-media"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'comment-media');

drop policy if exists "Authenticated can delete comment-media" on storage.objects;
create policy "Authenticated can delete comment-media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'comment-media');

-- ----------------------------------------------------------------------------
-- 6. LAVERNE SPINE 2D ANIMATION STUDIO CLIPS (`laverne_animations`)
-- ----------------------------------------------------------------------------
create table if not exists public.laverne_animations (
  clip_name text primary key
    check (clip_name in ('idle', 'walk', 'dance', 'talk1', 'talk2', 'work', 'suppress')),
  duration_ms integer not null default 1000,
  loop boolean not null default true,
  rig_overrides jsonb not null default '{}'::jsonb,
  tracks jsonb not null default '{"bones":{},"sprites":[]}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.laverne_animations enable row level security;

drop policy if exists "Public can read laverne_animations" on public.laverne_animations;
create policy "Public can read laverne_animations"
  on public.laverne_animations for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated can manage laverne_animations" on public.laverne_animations;
create policy "Authenticated can manage laverne_animations"
  on public.laverne_animations for all
  to authenticated
  using (true)
  with check (true);

