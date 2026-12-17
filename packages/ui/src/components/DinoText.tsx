import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import { colors, typography } from '../theme/tokens';

type HeadingVariant = 'display' | 'h1' | 'h2' | 'h3';

export interface DinoHeadingProps extends TextProps {
  variant?: HeadingVariant;
  color?: string;
}

export function DinoHeading({
  variant = 'h2',
  color = colors.textPrimary,
  style,
  children,
  ...rest
}: DinoHeadingProps) {
  const typeStyle: TextStyle = typography[variant];

  return (
    <Text
      accessibilityRole="header"
      allowFontScaling
      style={[typeStyle, { color }, style]}
      {...rest}
    >
      {children}
    </Text>
  );
}

export interface DinoBodyProps extends TextProps {
  large?: boolean;
  muted?: boolean;
  color?: string;
}

export function DinoBody({
  large = false,
  muted = false,
  color,
  style,
  children,
  ...rest
}: DinoBodyProps) {
  const resolvedColor = color ?? (muted ? colors.textSecondary : colors.textPrimary);
  const typeStyle = large ? typography.bodyLarge : typography.body;

  return (
    <Text allowFontScaling style={[typeStyle, { color: resolvedColor }, style]} {...rest}>
      {children}
    </Text>
  );
}

export interface DinoLabelProps extends TextProps {
  caption?: boolean;
  color?: string;
}

export function DinoLabel({
  caption = false,
  color = colors.textSecondary,
  style,
  children,
  ...rest
}: DinoLabelProps) {
  const typeStyle = caption ? typography.caption : typography.label;

  return (
    <Text allowFontScaling style={[typeStyle, { color }, style]} {...rest}>
      {children}
    </Text>
  );
}
