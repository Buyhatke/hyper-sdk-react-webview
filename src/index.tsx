import { Platform, NativeModules } from 'react-native';
import React, { useRef, useCallback } from 'react';
import { WebView } from 'react-native-webview';
import type { HyperWebViewProps, HyperWebViewNativeModule } from './types';

const LINKING_ERROR =
  `The package 'hyper-sdk-react-webview' doesn't seem to be linked. Make sure: \n\n` +
  Platform.select({ ios: "- You have run 'pod install'\n", default: '' }) +
  '- You rebuilt the app after installing the package\n' +
  '- You are not using Expo Go\n';

const HyperWebViewModule =
  NativeModules.HyperWebViewModule as HyperWebViewNativeModule;

if (!HyperWebViewModule) {
  throw new Error(LINKING_ERROR);
}

// Export types for TypeScript users
export type { HyperWebViewProps } from './types';

/**
 * HyperWebView - A React Native WebView component with HyperSDKWebView integration
 *
 * This component wraps react-native-webview and adds HyperWebView services
 * for UPI Intent integration. It works with both Old and New Architecture.
 * Ref is forwarded to the inner WebView so goBack, goForward, reload, etc. work.
 *
 * @example
 * ```tsx
 * import HyperWebView from 'hyper-sdk-react-webview';
 *
 * <HyperWebView
 *   ref={webViewRef}
 *   source={{ uri: 'https://example.com' }}
 *   iframeIntegration={true}
 *   style={{ flex: 1 }}
 * />
 * ```
 */
const HyperWebView = React.forwardRef<WebView, HyperWebViewProps>(
  function HyperWebView({ iframeIntegration, onLoadStart, onNavigationStateChange, ...webViewProps }, ref) {
    const isInitializedRef = useRef(false);
    const reactTagRef = useRef<number | null>(null);

    const initializeHyperWebView = useCallback(async (reactTag: number) => {
      if (isInitializedRef.current) return;
      try {
        await HyperWebViewModule.initializeHyperWebView(
          reactTag,
          iframeIntegration || false
        );
        isInitializedRef.current = true;
        reactTagRef.current = reactTag;
        console.log('HyperWebView initialized successfully with tag:', reactTag);
      } catch (error) {
        console.warn('Failed to initialize HyperWebView:', error);
      }
    }, [iframeIntegration]);

    React.useEffect(() => {
      return () => {
        const reactTag = reactTagRef.current;
        if (reactTag != null) {
          HyperWebViewModule.cleanupHyperWebView(reactTag);
        }
      };
    }, []);

    const handleLoadStart = useCallback(
      (event: any) => {
        if (!isInitializedRef.current && event?.nativeEvent?.target) {
          const reactTag = event.nativeEvent.target;
          if (typeof reactTag === 'number') {
            console.log('HyperWebView: Initializing HyperWebView');
            initializeHyperWebView(reactTag);
          }
        }
        onLoadStart?.(event);
      },
      [initializeHyperWebView, onLoadStart]
    );

    const handleNavigationStateChange = useCallback(
      (navState: any) => {
        if (isInitializedRef.current && reactTagRef.current != null) {
          console.log('HyperWebView: attach on HyperWebView');
          HyperWebViewModule.attachHyperWebView(reactTagRef.current).catch(
            (error: unknown) =>
              console.warn('Failed to attach HyperWebView:', error)
          );
        }
        onNavigationStateChange?.(navState);
      },
      [onNavigationStateChange]
    );

    return (
      <WebView
        ref={ref}
        {...webViewProps}
        onLoadStart={handleLoadStart}
        onNavigationStateChange={handleNavigationStateChange}
      />
    );
  }
);

export default HyperWebView;
