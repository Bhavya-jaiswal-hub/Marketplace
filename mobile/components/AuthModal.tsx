import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, touchTarget } from '@/constants/tokens';
import { useAuth } from '@/context/AuthContext';
import { Button } from './Button';
import { Badge } from './Badge';

export const AuthModal: React.FC = () => {
  const { isAuthModalOpen, closeAuthModal, login, register } = useAuth();
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accountType, setAccountType] = useState<'CUSTOMER' | 'SELLER'>('CUSTOMER');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const resetForm = () => {
    setFullName('');
    setEmail('');
    setPassword('');
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleClose = () => {
    resetForm();
    closeAuthModal();
  };

  const handleSubmit = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email || !password) {
      setErrorMessage('Please fill in both email and password.');
      return;
    }

    if (mode === 'register' && !fullName.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await login({ email: email.trim().toLowerCase(), password });
        resetForm();
      } else {
        const result = await register({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          accountType,
        });
        setSuccessMessage(
          result.message || 'Account created! Verification instructions sent to your email.'
        );
        setTimeout(() => {
          setMode('signin');
          setSuccessMessage(null);
        }, 2000);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Authentication failed. Please check credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={isAuthModalOpen}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
      testID="auth-modal"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <Pressable style={styles.backdrop} onPress={handleClose} />

        <View style={styles.sheetContainer}>
          {/* Header Bar */}
          <View style={styles.sheetHeader}>
            <View style={styles.dragPill} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close sign in dialog"
              onPress={handleClose}
              style={styles.closeButton}
            >
              <Ionicons name="close" size={20} color={colors.text.secondary} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={[
              styles.sheetContent,
              { paddingBottom: Math.max(36, insets.bottom + 24) },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Title & Eyebrow */}
            <View style={styles.brandRow}>
              <Badge variant="verified" size="sm" label="Artisan Identity" />
            </View>
            <Text style={styles.modalTitle}>
              {mode === 'signin' ? 'Welcome Back' : 'Join The Marketplace'}
            </Text>
            <Text style={styles.modalSubtitle}>
              {mode === 'signin'
                ? 'Sign in to access your saved bag, shipping addresses, and orders.'
                : 'Create an account to shop authentic Men, Women, and Kids weaves.'}
            </Text>

            {/* Mode Switcher Tabs */}
            <View style={styles.tabContainer}>
              <Pressable
                style={[styles.tabButton, mode === 'signin' && styles.tabButtonActive]}
                onPress={() => {
                  setMode('signin');
                  setErrorMessage(null);
                }}
              >
                <Text
                  style={[styles.tabText, mode === 'signin' && styles.tabTextActive]}
                >
                  Sign In
                </Text>
              </Pressable>
              <Pressable
                style={[styles.tabButton, mode === 'register' && styles.tabButtonActive]}
                onPress={() => {
                  setMode('register');
                  setErrorMessage(null);
                }}
              >
                <Text
                  style={[styles.tabText, mode === 'register' && styles.tabTextActive]}
                >
                  Create Account
                </Text>
              </Pressable>
            </View>

            {/* Error & Success Feedback Banners */}
            {errorMessage && (
              <View style={styles.errorBanner} testID="auth-error-banner">
                <Ionicons name="alert-circle" size={18} color={colors.status.error} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            )}

            {successMessage && (
              <View style={styles.successBanner} testID="auth-success-banner">
                <Ionicons name="checkmark-circle" size={18} color={colors.status.success} />
                <Text style={styles.successText}>{successMessage}</Text>
              </View>
            )}

            {/* Form Fields */}
            {mode === 'register' && (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Full Name</Text>
                <TextInput
                  placeholder="e.g. Bhavya Jaiswal"
                  placeholderTextColor={colors.text.muted}
                  value={fullName}
                  onChangeText={setFullName}
                  style={styles.textInput}
                  autoCapitalize="words"
                />
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Email Address</Text>
              <TextInput
                placeholder="name@example.com"
                placeholderTextColor={colors.text.muted}
                value={email}
                onChangeText={setEmail}
                style={styles.textInput}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Password</Text>
              <TextInput
                placeholder="Minimum 8 characters"
                placeholderTextColor={colors.text.muted}
                value={password}
                onChangeText={setPassword}
                style={styles.textInput}
                secureTextEntry
              />
            </View>

            {mode === 'register' && (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>I am joining as</Text>
                <View style={styles.roleSelectorRow}>
                  <Pressable
                    style={[
                      styles.roleChip,
                      accountType === 'CUSTOMER' && styles.roleChipActive,
                    ]}
                    onPress={() => setAccountType('CUSTOMER')}
                  >
                    <Text
                      style={[
                        styles.roleChipText,
                        accountType === 'CUSTOMER' && styles.roleChipTextActive,
                      ]}
                    >
                      Family Shopper
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.roleChip,
                      accountType === 'SELLER' && styles.roleChipActive,
                    ]}
                    onPress={() => setAccountType('SELLER')}
                  >
                    <Text
                      style={[
                        styles.roleChipText,
                        accountType === 'SELLER' && styles.roleChipTextActive,
                      ]}
                    >
                      Artisan Merchant
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* Primary Action Button */}
            <View style={styles.actionContainer}>
              <Button
                title={mode === 'signin' ? 'Sign In to Marketplace' : 'Create My Account'}
                variant="primary"
                size="md"
                loading={submitting}
                onPress={handleSubmit}
                fullWidth
                testID="auth-submit-button"
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(35, 31, 28, 0.45)', // Warm espresso dimming backdrop
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
  },
  sheetContainer: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.sheet, // 20px
    borderTopRightRadius: radii.sheet,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '85%',
  },
  sheetHeader: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
    position: 'relative',
  },
  dragPill: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
  },
  closeButton: {
    position: 'absolute',
    top: 10,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetContent: {
    paddingHorizontal: 20,
    paddingBottom: 36,
  },
  brandRow: {
    marginBottom: 6,
  },
  modalTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 22,
    lineHeight: 28,
    color: colors.text.primary,
    marginBottom: 4,
  },
  modalSubtitle: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.secondary,
    marginBottom: 16,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.sm,
    padding: 3,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: radii.sm - 2,
  },
  tabButtonActive: {
    backgroundColor: colors.surface,
    shadowColor: '#231F1C',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.secondary,
  },
  tabTextActive: {
    fontFamily: 'Outfit_600SemiBold',
    color: colors.text.primary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.status.errorLight,
    borderWidth: 1,
    borderColor: '#FECDCA',
    borderRadius: radii.sm,
    padding: 10,
    marginBottom: 14,
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.status.error,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.status.successLight,
    borderWidth: 1,
    borderColor: '#A6F4C5',
    borderRadius: radii.sm,
    padding: 10,
    marginBottom: 14,
    gap: 8,
  },
  successText: {
    flex: 1,
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.status.success,
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    color: colors.text.primary,
    marginBottom: 6,
  },
  textInput: {
    height: touchTarget.minHeight, // Strict 48px touch target
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: 14,
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    color: colors.text.primary,
  },
  roleSelectorRow: {
    flexDirection: 'row',
    gap: 10,
  },
  roleChip: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
  },
  roleChipActive: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.brand.light,
  },
  roleChipText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 13,
    color: colors.text.secondary,
  },
  roleChipTextActive: {
    color: colors.brand.deep,
    fontFamily: 'Outfit_600SemiBold',
  },
  actionContainer: {
    marginTop: 8,
  },
});
