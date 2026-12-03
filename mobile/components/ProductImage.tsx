import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Text,
  ViewStyle,
  StyleProp,
  ImageSourcePropType,
} from 'react-native';
import { Image, ImageSource } from 'expo-image';
import { colors, productImage, radii } from '@/constants/tokens';

export interface ProductImageProps {
  uri?: string | null;
  source?: ImageSourcePropType | ImageSource | string;
  aspectRatio?: number; // Strict 3:4 default per Design System
  borderRadius?: number;
  className?: string;
  style?: StyleProp<ViewStyle>;
  alt?: string;
  testID?: string;
  cachePolicy?: 'none' | 'disk' | 'memory' | 'memory-disk';
  priority?: 'low' | 'normal' | 'high';
  transition?: number;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  uri,
  source,
  aspectRatio = productImage.aspectRatio, // 3 / 4 (0.75)
  borderRadius = radii.card,
  className = '',
  style,
  alt = 'Product Image',
  testID = 'product-image',
  cachePolicy = 'memory-disk',
  priority = 'normal',
  transition = 200,
}) => {
  const [loading, setLoading] = useState(Boolean(uri || source));
  const [hasError, setHasError] = useState(false);

  const imageSource = source
    ? source
    : uri
    ? { uri }
    : null;

  return (
    <View
      testID={testID}
      style={[
        styles.container,
        {
          aspectRatio,
          borderRadius,
        },
        style,
      ]}
      className={`relative overflow-hidden bg-canvas ${className}`}
    >
      {imageSource && !hasError ? (
        <>
          <Image
            source={imageSource as any}
            accessibilityLabel={alt}
            style={[
              StyleSheet.absoluteFill,
              { borderRadius },
            ]}
            contentFit={productImage.resizeMode}
            cachePolicy={cachePolicy}
            priority={priority}
            transition={transition}
            onLoadStart={() => setLoading(true)}
            onLoad={() => setLoading(false)}
            onError={() => {
              setLoading(false);
              setHasError(true);
            }}
          />
          {loading && (
            <View
              testID="product-image-loading"
              style={[
                StyleSheet.absoluteFill,
                styles.shimmerContainer,
                { borderRadius },
              ]}
            >
              <ActivityIndicator size="small" color={colors.brand.primary} />
            </View>
          )}
        </>
      ) : (
        <View
          testID="product-image-placeholder"
          style={[
            StyleSheet.absoluteFill,
            styles.placeholderContainer,
            { borderRadius },
          ]}
        >
          <View style={styles.placeholderIconContainer}>
            <Text style={styles.placeholderIconText}>✦</Text>
          </View>
          <Text style={styles.placeholderText}>Apparel Preview</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: colors.canvas, // Soft cream silk background
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  shimmerContainer: {
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderContainer: {
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  placeholderIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  placeholderIconText: {
    color: colors.text.secondary,
    fontSize: 16,
  },
  placeholderText: {
    color: colors.text.muted,
    fontSize: 12,
    fontFamily: 'Outfit_500Medium',
    letterSpacing: 0.2,
  },
});
