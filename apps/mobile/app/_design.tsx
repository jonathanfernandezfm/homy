import { CHORE_CATALOG, ICON_KEYS } from '@hofy/domain';
import { type ReactElement, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { contrastRatio } from '../src/design/contrast';
import { CHORE_COLUMN_MIN_WIDTH } from '../src/design/layout';
import {
  avatarInkFor,
  colors,
  fontSize,
  memberAvatarColors,
  memberColors,
  radius,
  shadows,
  spacing,
  tileTintAt,
  tileTints,
} from '../src/design/tokens';
import { type TextVariant, textVariants } from '../src/design/typography';
import { type Language, SUPPORTED_LANGUAGES, setLanguage } from '../src/lib/i18n';
import { translateCatalogKey } from '../src/lib/i18n/chore-name';
import { Avatar } from '../src/ui/atoms/avatar';
import { Button } from '../src/ui/atoms/button';
import { Card } from '../src/ui/atoms/card';
import { Chip } from '../src/ui/atoms/chip';
import { Divider } from '../src/ui/atoms/divider';
import { IconTile } from '../src/ui/atoms/icon-tile';
import { PointsBadge } from '../src/ui/atoms/points-badge';
import { Skeleton, SkeletonLines } from '../src/ui/atoms/skeleton';
import { Text } from '../src/ui/atoms/text';
import { TextField } from '../src/ui/atoms/text-field';
import { uiIcons } from '../src/ui/icons/registry';
import { CatMascot, MASCOT_CATS, MASCOT_POSES } from '../src/ui/illustrations/cat';
import { SPRIG_KINDS, Sprig } from '../src/ui/illustrations/sprigs';
import { EmptyState } from '../src/ui/molecules/empty-state';
import { InlineNotice } from '../src/ui/molecules/inline-notice';
import { ListRow } from '../src/ui/molecules/list-row';
import { QuickLogTile } from '../src/ui/molecules/quick-log-tile';
import { SectionHeader } from '../src/ui/molecules/section-header';
import { TaskCard } from '../src/ui/molecules/task-card';
import { Toast } from '../src/ui/molecules/toast';
import { Screen } from '../src/ui/organisms/screen';
import { Sheet } from '../src/ui/organisms/sheet';
import { TabBar, type TabKey } from '../src/ui/organisms/tab-bar';
import { TileGrid } from '../src/ui/organisms/tile-grid';

/**
 * `/_design` — the whole design system on one scrollable page.
 *
 * It exists so the look can be reviewed in the browser (`pnpm dev:web`) without
 * a database, a session or a single feature screen, and so that a token added
 * in `src/design` is visible here the same day. It is a development surface:
 * `_design` is not reachable from any link in the product, and its copy lives
 * under the `design.*` i18n namespace, which ships but is never shown.
 *
 * The language switch at the top is the point of the whole page — it is how the
 * Spanish copy gets looked at rather than assumed.
 */

/* ------------------------------------------------------------------ pieces */

/** The three shapes a Today line takes, plus one caught mid-log. */
const TASK_SAMPLES = [
  { key: 'wash-dishes', iconKey: 'dishes', points: 10, overdue: false, who: 'mine', busy: false },
  {
    key: 'take-out-trash',
    iconKey: 'trash',
    points: 5,
    overdue: true,
    who: 'anyone',
    busy: false,
  },
  {
    key: 'walk-dog',
    iconKey: 'dog-walk',
    points: 15,
    overdue: false,
    who: 'other',
    busy: true,
  },
] as const;

function Gallery({
  title,
  caption,
  children,
}: {
  title: string;
  caption?: string;
  children: ReactNode;
}): ReactElement {
  return (
    <View style={styles.section}>
      <SectionHeader title={title} caption={caption} />
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function Swatch({ name, value }: { name: string; value: string }): ReactElement {
  return (
    <View style={styles.swatch}>
      <View style={[styles.swatchChip, { backgroundColor: value }]} />
      <Text variant="caption" numberOfLines={1}>
        {name}
      </Text>
      <Text variant="caption" tone="inkFaint" numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const TEXT_VARIANTS = Object.keys(textVariants) as readonly TextVariant[];

/** Column floors for the galleries `TileGrid` lays out; see `design/layout.ts`. */
const SWATCH_WIDTH = 92;
const CONTRAST_WIDTH = 132;
const ICON_CELL_WIDTH = 72;

/**
 * A sample of a text colour on the fill it is painted on, with the measured
 * ratio under it. The whole table is asserted in `test/contrast.test.ts`; this
 * is so the deep tokens can be *seen* next to the painted hues they derive
 * from, which is the only way to tell whether the palette still feels cozy.
 */
function ContrastSample({
  label,
  text,
  on,
}: {
  label: string;
  text: string;
  on: string;
}): ReactElement {
  return (
    <View style={styles.contrastCell}>
      <View style={[styles.contrastPatch, { backgroundColor: on }]}>
        <Text variant="label" style={{ color: text }} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text variant="caption" tone="inkSoft">
        {`${contrastRatio(text, on).toFixed(2)}:1`}
      </Text>
    </View>
  );
}

/* ------------------------------------------------------------------- route */

export default function DesignGalleryRoute(): ReactElement {
  const { t, i18n } = useTranslation();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [fieldValue, setFieldValue] = useState('');
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [selectedChip, setSelectedChip] = useState('teal');
  const current = i18n.language as Language;

  return (
    <Screen sprig="olive">
      <View style={styles.page}>
        <SectionHeader title={t('design.title')} caption={t('design.caption')} />

        {/* ------------------------------------------------------ language */}
        <View style={styles.row}>
          <Text variant="label" tone="inkSoft">
            {t('common.language')}
          </Text>
          {SUPPORTED_LANGUAGES.map((language) => (
            <Chip
              key={language}
              label={language === 'en' ? t('common.english') : t('common.spanish')}
              tone="sage"
              selected={current.startsWith(language)}
              onPress={() => setLanguage(language)}
            />
          ))}
        </View>

        {/* -------------------------------------------------------- colour */}
        <Gallery title={t('design.colors')}>
          <TileGrid minColumnWidth={SWATCH_WIDTH}>
            {Object.entries(colors).map(([name, value]) => (
              <Swatch key={name} name={name} value={value} />
            ))}
          </TileGrid>
        </Gallery>

        <Gallery title={t('design.memberColors')} caption={t('design.memberColorsCaption')}>
          <View style={styles.row}>
            {memberColors.map((value, index) => (
              <View key={value} style={styles.memberSwatch}>
                <Avatar name={`Member ${index + 1}`} color={memberAvatarColors[index]} size="md" />
                <View style={[styles.chartChip, { backgroundColor: value }]} />
                <Text variant="caption" tone="inkSoft">
                  {value}
                </Text>
                <Text variant="caption" tone="inkSoft">
                  {memberAvatarColors[index]}
                </Text>
              </View>
            ))}
          </View>
        </Gallery>

        {/* ------------------------------------------------------ contrast */}
        <Gallery title={t('design.contrast')} caption={t('design.contrastCaption')}>
          <TileGrid minColumnWidth={CONTRAST_WIDTH}>
            <ContrastSample label="terracotta" text={colors.onDark} on={colors.terracotta} />
            <ContrastSample
              label="terracottaDeep"
              text={colors.onDark}
              on={colors.terracottaDeep}
            />
            <ContrastSample label="sage700" text={colors.onDark} on={colors.sage700} />
            <ContrastSample label="sage800" text={colors.onDark} on={colors.sage800} />
            <ContrastSample label="teal600" text={colors.onDark} on={colors.teal600} />
            <ContrastSample label="teal700" text={colors.onDark} on={colors.teal700} />
            <ContrastSample label="inkFaint" text={colors.inkFaint} on={colors.paperRaised} />
            <ContrastSample label="inkSoft" text={colors.inkSoft} on={colors.paperRaised} />
          </TileGrid>
          <TileGrid minColumnWidth={CONTRAST_WIDTH}>
            {memberAvatarColors.map((value) => (
              <ContrastSample key={value} label={value} text={avatarInkFor(value)} on={value} />
            ))}
          </TileGrid>
        </Gallery>

        {/* ----------------------------------------------------------- type */}
        <Gallery title={t('design.typography')} caption={t('design.sampleCaption')}>
          {TEXT_VARIANTS.map((variant) => (
            <View key={variant} style={styles.typeRow}>
              <Text variant="caption" tone="inkFaint" style={styles.typeName}>
                {variant}
              </Text>
              <Text variant={variant} numberOfLines={1} style={styles.typeSample}>
                {t('design.sampleTitle')}
              </Text>
            </View>
          ))}
          <Divider />
          <Text variant="body">{t('design.sampleBody')}</Text>
        </Gallery>

        {/* --------------------------------------------- spacing and radius */}
        <Gallery title={t('design.spacingRadius')}>
          <View style={styles.row}>
            {Object.entries(spacing).map(([name, value]) => (
              <View key={name} style={styles.metric}>
                <View style={[styles.metricBar, { width: value }]} />
                <Text variant="caption" tone="inkFaint">{`${name} · ${value}`}</Text>
              </View>
            ))}
          </View>
          <View style={styles.row}>
            {Object.entries(radius).map(([name, value]) => (
              <View key={name} style={styles.metric}>
                <View style={[styles.radiusBox, { borderRadius: value }]} />
                <Text variant="caption" tone="inkFaint">{`${name} · ${value}`}</Text>
              </View>
            ))}
          </View>
          <View style={styles.row}>
            {Object.entries(fontSize).map(([name, value]) => (
              <Chip key={name} label={`${name} ${value}`} tone="neutral" />
            ))}
          </View>
        </Gallery>

        {/* -------------------------------------------------------- shadows */}
        <Gallery title={t('design.shadows')}>
          <View style={styles.row}>
            {Object.keys(shadows).map((name) => (
              <View key={name} style={styles.metric}>
                <Card
                  elevation={name as keyof typeof shadows}
                  padding="lg"
                  style={styles.shadowBox}
                >
                  <Text variant="caption">{name}</Text>
                </Card>
              </View>
            ))}
          </View>
        </Gallery>

        {/* ---------------------------------------------------------- atoms */}
        <Gallery title={t('design.atoms')}>
          <View style={styles.stack}>
            <Button label={t('common.save')} variant="primary" />
            <Button label={t('common.cancel')} variant="secondary" />
            <Button label={t('common.skip')} variant="ghost" />
            <Button label={t('household.leave')} variant="danger" icon={uiIcons.leave} />
            <Button label={t('common.loading')} loading />
            <Button label={t('common.save')} disabled />
            <Button label={t('common.next')} size="lg" fullWidth icon={uiIcons.chevronRight} />
          </View>

          <View style={styles.row}>
            {(['neutral', 'sage', 'teal', 'marigold', 'terracotta'] as const).map((tone) => (
              <Chip
                key={tone}
                label={tone}
                tone={tone}
                selected={selectedChip === tone}
                onPress={() => setSelectedChip(tone)}
              />
            ))}
          </View>

          <View style={styles.row}>
            <Avatar name="Ana Ruiz" seed="member-1" size="sm" />
            <Avatar name="Luis Peña" seed="member-2" size="md" />
            <Avatar name="Mia" seed="member-3" size="lg" highlighted />
          </View>

          <View style={styles.row}>
            <PointsBadge
              points={5}
              size="sm"
              accessibilityLabel={t('common.points', { count: 5 })}
            />
            <PointsBadge
              points={15}
              signed
              accessibilityLabel={t('common.points', { count: 15 })}
            />
            <PointsBadge
              points={240}
              size="lg"
              tone="sage"
              accessibilityLabel={t('common.points', { count: 240 })}
            />
            <PointsBadge
              points={-30}
              tone="quiet"
              accessibilityLabel={t('common.points', { count: -30 })}
            />
          </View>

          <TextField
            label={t('auth.email')}
            value={fieldValue}
            onChangeText={setFieldValue}
            placeholder="ana@hofy.test"
            keyboardType="email-address"
            autoCapitalize="none"
            hint={t('onboarding.notificationsCaption')}
          />
          <TextField
            label={t('auth.password')}
            value=""
            onChangeText={() => undefined}
            secureTextEntry
            error={t('error.invalid_invite_code')}
          />

          <Divider label={t('household.chores')} />

          <View style={styles.stack}>
            <Skeleton width="60%" height={24} radiusToken="sm" />
            <SkeletonLines />
          </View>
        </Gallery>

        {/* ------------------------------------------------------ icon tiles */}
        <Gallery title={t('design.icons')} caption={`${ICON_KEYS.length} keys`}>
          <View style={styles.row}>
            {tileTints.map((tint, index) => (
              <IconTile
                key={tint}
                iconKey="sparkle"
                tint={tint}
                size="md"
                accessibilityLabel={tint}
                selected={index === 0}
              />
            ))}
          </View>
          <TileGrid minColumnWidth={ICON_CELL_WIDTH}>
            {ICON_KEYS.map((iconKey, index) => (
              <View key={iconKey} style={styles.iconCell}>
                <IconTile iconKey={iconKey} index={index} size="sm" accessibilityLabel={iconKey} />
                <Text variant="caption" tone="inkFaint" numberOfLines={1} style={styles.iconLabel}>
                  {iconKey}
                </Text>
              </View>
            ))}
          </TileGrid>
        </Gallery>

        {/* ------------------------------------------------------- molecules */}
        <Gallery title={t('design.molecules')}>
          <View style={styles.stack}>
            {CHORE_CATALOG.slice(0, 4).map((chore, index) => (
              <ListRow
                key={chore.key}
                title={translateCatalogKey(t, chore.key)}
                subtitle={t(`area.${chore.area}`)}
                leading={
                  <IconTile
                    iconKey={chore.iconKey}
                    index={index}
                    size="sm"
                    accessibilityLabel={translateCatalogKey(t, chore.key)}
                  />
                }
                trailing={
                  <PointsBadge
                    points={chore.points}
                    size="sm"
                    accessibilityLabel={t('common.points', { count: chore.points })}
                  />
                }
                onPress={() => undefined}
              />
            ))}
          </View>

          <View style={styles.stack}>
            <InlineNotice tone="info" message={t('onboarding.notificationsBody')} />
            <InlineNotice tone="success" message={t('logging.successBody', { chore: 'Hofy' })} />
            <InlineNotice tone="warning" message={t('error.rate_limited')} />
            <InlineNotice
              tone="danger"
              title={t('error.title')}
              message={t('error.insufficient_points')}
            />
          </View>

          <View style={styles.stack}>
            <Toast
              tone="success"
              message={t('logging.successTitle')}
              actionLabel={t('common.undo')}
            />
            <Toast tone="neutral" message={t('common.loading')} />
            <Toast tone="danger" message={t('error.generic')} actionLabel={t('common.retry')} />
          </View>

          {/* Today's lines: one due, one that slipped, one somebody else owns. */}
          <View style={styles.stack}>
            {TASK_SAMPLES.map((sample, index) => (
              <TaskCard
                key={sample.key}
                iconKey={sample.iconKey}
                name={translateCatalogKey(t, sample.key)}
                points={sample.points}
                pointsLabel={t('common.points', { count: sample.points })}
                dueLabel={
                  sample.overdue
                    ? t('home.overdue', { when: t('home.whenYesterday') })
                    : t('home.dueToday')
                }
                overdue={sample.overdue}
                whoLabel={
                  sample.who === 'anyone'
                    ? t('home.anyone')
                    : sample.who === 'other'
                      ? t('home.assignedTo', { name: 'Luis' })
                      : null
                }
                onLog={() => undefined}
                busy={sample.busy}
                logHint={t('home.logHint')}
                index={index}
              />
            ))}
          </View>

          {/* The quick-log grid, including a tile mid-log. */}
          <TileGrid minColumnWidth={CHORE_COLUMN_MIN_WIDTH}>
            {CHORE_CATALOG.slice(0, 5).map((chore, index) => (
              <QuickLogTile
                key={chore.key}
                iconKey={chore.iconKey}
                label={translateCatalogKey(t, chore.key)}
                points={chore.points}
                pointsLabel={t('common.points', { count: chore.points })}
                onPress={() => undefined}
                busy={index === 1}
                index={index}
              />
            ))}
          </TileGrid>
        </Gallery>

        {/* ------------------------------------------------------- organisms */}
        <Gallery title={t('design.organisms')}>
          <Button
            label={t('household.stickers')}
            variant="secondary"
            icon={uiIcons.print}
            onPress={() => setSheetOpen(true)}
          />
          <Card padding="none" style={styles.tabBarPreview}>
            <TabBar
              activeKey={activeTab}
              onSelect={setActiveTab}
              onScan={() => setSheetOpen(true)}
              labels={{
                home: t('nav.home'),
                activity: t('nav.activity'),
                stats: t('nav.stats'),
                household: t('nav.household'),
              }}
              scanLabel={t('nav.scan')}
            />
          </Card>
          <EmptyState
            title={t('home.emptyTodayTitle')}
            body={t('home.emptyTodayBody')}
            pose="sleeping"
            actionLabel={t('home.quickLogTitle')}
          />
        </Gallery>

        {/* ---------------------------------------------------------- mascot */}
        <Gallery title={t('design.mascot')}>
          <View style={styles.row}>
            {MASCOT_POSES.map((pose) => (
              <View key={pose} style={styles.metric}>
                <CatMascot pose={pose} size={108} title={pose} />
                <Text variant="caption" tone="inkFaint">
                  {pose}
                </Text>
              </View>
            ))}
          </View>
          {/*
           * The same pose as each cat, which is also where the gaps show: a cell
           * that repeats a painting is one the art does not have yet
           * (`illustrations/cat.tsx`).
           */}
          <View style={styles.row}>
            {MASCOT_CATS.map((cat) => (
              <View key={cat} style={styles.metric}>
                <CatMascot pose="sitting" cat={cat} size={108} title={cat} />
                <Text variant="caption" tone="inkFaint">
                  {cat}
                </Text>
              </View>
            ))}
          </View>
        </Gallery>

        <Gallery title={t('design.sprigs')}>
          <View style={styles.row}>
            {SPRIG_KINDS.map((kind) => (
              <View key={kind} style={styles.metric}>
                <Sprig kind={kind} width={72} height={96} opacity={1} />
                <Text variant="caption" tone="inkFaint">
                  {kind}
                </Text>
              </View>
            ))}
          </View>
          <View style={styles.row}>
            <View style={[styles.tintStrip, { backgroundColor: colors[tileTintAt(0)] }]} />
            <View style={[styles.tintStrip, { backgroundColor: colors[tileTintAt(1)] }]} />
            <View style={[styles.tintStrip, { backgroundColor: colors[tileTintAt(2)] }]} />
            <View style={[styles.tintStrip, { backgroundColor: colors[tileTintAt(3)] }]} />
            <View style={[styles.tintStrip, { backgroundColor: colors[tileTintAt(4)] }]} />
          </View>
        </Gallery>
      </View>

      <Sheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t('logging.successTitle')}
        caption={t('design.sampleCaption')}
        dismissLabel={t('common.close')}
      >
        <View style={styles.sheetBody}>
          {/* The success sheet's own cat, so this preview matches it. */}
          <CatMascot pose="happy" size={120} />
          <PointsBadge
            points={15}
            signed
            size="lg"
            accessibilityLabel={t('common.points', { count: 15 })}
          />
          <Button label={t('common.close')} onPress={() => setSheetOpen(false)} fullWidth />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  section: {
    gap: spacing.md,
  },
  sectionBody: {
    gap: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  stack: {
    gap: spacing.md,
    alignSelf: 'stretch',
  },
  swatch: {
    gap: 2,
  },
  swatchChip: {
    height: 48,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  memberSwatch: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  chartChip: {
    width: 40,
    height: 10,
    borderRadius: 2,
  },
  contrastCell: {
    alignSelf: 'stretch',
    gap: spacing.xs,
  },
  contrastPatch: {
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.md,
  },
  typeName: {
    width: 110,
  },
  typeSample: {
    flex: 1,
  },
  metric: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  metricBar: {
    height: 12,
    backgroundColor: colors.sage500,
    borderRadius: 2,
  },
  radiusBox: {
    width: 56,
    height: 56,
    backgroundColor: colors.sage300,
  },
  shadowBox: {
    width: 96,
    alignItems: 'center',
  },
  iconCell: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  iconLabel: {
    textAlign: 'center',
  },
  tabBarPreview: {
    overflow: 'hidden',
    paddingTop: spacing.xxl,
  },
  tintStrip: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sheetBody: {
    alignItems: 'center',
    gap: spacing.lg,
  },
});
