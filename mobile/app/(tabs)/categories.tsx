import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii } from '@/constants/tokens';
import { Badge } from '@/components/Badge';

interface CategorySection {
  id: string;
  name: string;
  subtitle: string;
  iconName: keyof typeof Ionicons.glyphMap;
  sizeSet: string;
  items: Array<{ id: string; name: string; count: number }>;
}

const DEPARTMENTS: CategorySection[] = [
  {
    id: 'men',
    name: "Men's Apparel",
    subtitle: 'Classic kurtas, tailored shirts, linen trousers & ethnic jackets',
    iconName: 'shirt-outline',
    sizeSet: 'XS, S, M, L, XL, XXL (Apparel Curve)',
    items: [
      { id: 'm-1', name: 'Cotton & Khadi Kurtas', count: 142 },
      { id: 'm-2', name: 'Nehru & Modi Jackets', count: 68 },
      { id: 'm-3', name: 'Formal Oxford & Linen Shirts', count: 185 },
      { id: 'm-4', name: 'Dhotis & Churidar Bottoms', count: 44 },
    ],
  },
  {
    id: 'women',
    name: "Women's Apparel",
    subtitle: 'Chanderi sarees, artisanal kurtis, dupattas & festive lehengas',
    iconName: 'sparkles-outline',
    sizeSet: 'Free Size (Sarees) · XS to XXL (Kurtis & Suits)',
    items: [
      { id: 'w-1', name: 'Handloom Sarees (Chanderi, Banarasi)', count: 320 },
      { id: 'w-2', name: 'Anarkali & Straight Kurtis', count: 215 },
      { id: 'w-3', name: 'Stitched Salwar Suit Sets', count: 98 },
      { id: 'w-4', name: 'Artisan Zari Dupattas', count: 76 },
    ],
  },
  {
    id: 'kids',
    name: 'Kids & Family',
    subtitle: 'Gentle combed cotton festive wear for boys, girls & toddlers',
    iconName: 'happy-outline',
    sizeSet: 'Age 2-3Y to 13-14Y (Kids Standard)',
    items: [
      { id: 'k-1', name: 'Boys Kurta-Pyjama Sets', count: 88 },
      { id: 'k-2', name: 'Girls Block-Printed Frocks & Ghagras', count: 94 },
      { id: 'k-3', name: 'Toddler Soft Pure Cotton Daily Wear', count: 62 },
    ],
  },
  {
    id: 'fabrics',
    name: 'Handloom Fabrics & Yardage',
    subtitle: 'Unstitched pure weave yardage directly from certified master artisans',
    iconName: 'color-palette-outline',
    sizeSet: 'Sold by Meter (1m to 10m)',
    items: [
      { id: 'f-1', name: 'Certified Khadi Weave', count: 45 },
      { id: 'f-2', name: 'Hand-Block Printed Mulmul', count: 52 },
      { id: 'f-3', name: 'Pure Linen Yardage', count: 39 },
    ],
  },
];

export default function CategoriesScreen() {
  const [expandedDept, setExpandedDept] = useState<string | null>('men');

  const toggleDept = (id: string) => {
    setExpandedDept((prev) => (prev === id ? null : id));
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.eyebrow}>CATALOG & DEPARTMENTS</Text>
          <Text style={styles.title}>Categories</Text>
          <Text style={styles.subtitle}>
            Explore authentic Men, Women & Kids apparel collections
          </Text>
        </View>

        {/* Size Sets Governance Banner (SRS FR-3, BR-3) */}
        <View style={styles.sizeSetBanner}>
          <View style={styles.bannerIconContainer}>
            <Ionicons
              name="shield-checkmark-outline"
              size={20}
              color={colors.trust.olive}
            />
          </View>
          <View style={styles.bannerTextContainer}>
            <Text style={styles.bannerTitle}>Data-Driven Size Curves</Text>
            <Text style={styles.bannerBody}>
              Every category enforces standard size sets (XS–XXL or Footwear UK 6–10)
              to guarantee fit consistency across independent shopkeepers.
            </Text>
          </View>
        </View>

        {/* Department Accordion Cards */}
        <View style={styles.departmentList}>
          {DEPARTMENTS.map((dept) => {
            const isExpanded = expandedDept === dept.id;
            return (
              <View key={dept.id} style={styles.deptCard}>
                <Pressable
                  onPress={() => toggleDept(dept.id)}
                  style={styles.deptCardHeader}
                >
                  <View style={styles.deptIconBadge}>
                    <Ionicons
                      name={dept.iconName}
                      size={22}
                      color={colors.brand.primary}
                    />
                  </View>
                  <View style={styles.deptInfo}>
                    <Text style={styles.deptName}>{dept.name}</Text>
                    <Text style={styles.deptSubtitle}>{dept.subtitle}</Text>
                    <View style={styles.sizeTagRow}>
                      <Badge
                        variant="neutral"
                        size="sm"
                        label={dept.sizeSet}
                      />
                    </View>
                  </View>
                  <Ionicons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={colors.text.secondary}
                  />
                </Pressable>

                {isExpanded && (
                  <View style={styles.subItemsList}>
                    {dept.items.map((item) => (
                      <Pressable
                        key={item.id}
                        style={styles.subItemRow}
                        onPress={() => {}}
                      >
                        <Text style={styles.subItemName}>{item.name}</Text>
                        <View style={styles.subItemCountBadge}>
                          <Text style={styles.subItemCountText}>
                            {item.count} styles
                          </Text>
                          <Ionicons
                            name="chevron-forward"
                            size={14}
                            color={colors.text.muted}
                          />
                        </View>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scrollContent: {
    paddingBottom: 28,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  eyebrow: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 10,
    letterSpacing: 1.2,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  title: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 26,
    lineHeight: 32,
    color: colors.text.primary,
  },
  subtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: colors.text.secondary,
    marginTop: 4,
  },
  sizeSetBanner: {
    flexDirection: 'row',
    backgroundColor: colors.trust.oliveLight,
    borderWidth: 1,
    borderColor: '#D4DEC9',
    borderRadius: radii.card,
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 14,
    alignItems: 'center',
  },
  bannerIconContainer: {
    marginRight: 12,
  },
  bannerTextContainer: {
    flex: 1,
  },
  bannerTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.trust.oliveDeep,
    marginBottom: 2,
  },
  bannerBody: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    lineHeight: 16,
    color: colors.text.secondary,
  },
  departmentList: {
    paddingHorizontal: 16,
    gap: 12,
  },
  deptCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    overflow: 'hidden',
  },
  deptCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  deptIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brand.light,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  deptInfo: {
    flex: 1,
  },
  deptName: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 17,
    lineHeight: 22,
    color: colors.text.primary,
  },
  deptSubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    lineHeight: 16,
    color: colors.text.secondary,
    marginTop: 2,
  },
  sizeTagRow: {
    marginTop: 6,
  },
  subItemsList: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    backgroundColor: colors.surfaceSubtle,
  },
  subItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  subItemName: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    color: colors.text.primary,
  },
  subItemCountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  subItemCountText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.text.secondary,
  },
});
