import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Dish } from '@/components/dish';
import { Message, Notice } from '@/components/message';
import { OffCredit } from '@/components/off-credit';
import { AppText } from '@/components/text';
import { Radius, Size, Space } from '@/constants/theme';
import { scannedBarcode } from '@/features/products/barcode';
import { lookupBarcode } from '@/features/products/lookup';
import {
  ProductLookupError,
  productItemName,
  type Product,
} from '@/features/products/openfoodfacts';
import { resolvePick } from '@/features/products/picker';
import { useTheme } from '@/hooks/use-theme';

type State =
  | { step: 'scanning' }
  | { step: 'looking'; barcode: string }
  | { step: 'found'; product: Product }
  | { step: 'missing'; barcode: string }
  | { step: 'error'; message: string };

export default function ScanBarcodeScreen() {
  const { pickId } = useLocalSearchParams<{ pickId?: string }>();
  const theme = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState] = useState<State>({ step: 'scanning' });
  const handling = useRef(false);

  const done = (product: Product) => {
    resolvePick(pickId, product);
    router.back();
  };

  const onScanned = async (scan: BarcodeScanningResult) => {
    if (handling.current) return;
    const barcode = scannedBarcode(scan);
    if (!barcode) return; // not a product barcode (e.g. a QR code); keep scanning
    handling.current = true;
    setState({ step: 'looking', barcode });
    try {
      const product = await lookupBarcode(barcode);
      setState(product ? { step: 'found', product } : { step: 'missing', barcode });
    } catch (error) {
      setState({
        step: 'error',
        message: error instanceof ProductLookupError ? error.message : "Couldn't look that up.",
      });
    }
  };

  const rescan = () => {
    handling.current = false;
    setState({ step: 'scanning' });
  };

  if (Platform.OS === 'web') {
    return <Message body="Barcode scanning works in the phone app." />;
  }
  if (!permission) return <Message busyLabel="Checking camera permission" />;
  if (!permission.granted) {
    return (
      <Message
        title="Camera needed"
        body="X-Pire uses the camera to read product barcodes. Nothing is recorded.">
        <Button
          label="Allow camera"
          icon="camera-outline"
          onPress={() => void requestPermission()}
        />
      </Message>
    );
  }

  return (
    <View style={styles.flex}>
      <CameraView
        style={styles.flex}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={state.step === 'scanning' ? (r) => void onScanned(r) : undefined}
      />
      <View pointerEvents="none" style={styles.frameWrap}>
        <View style={[styles.frame, { borderColor: theme.dish }]} />
      </View>
      <SafeAreaView
        edges={['bottom']}
        style={[styles.sheet, { backgroundColor: theme.sheet }]}
        accessibilityLiveRegion="polite">
        <View style={styles.sheetContent}>
          {state.step === 'scanning' ? (
            <AppText variant="bodyStrong" center>
              Point the camera at the product’s barcode.
            </AppText>
          ) : null}
          {state.step === 'looking' ? (
            <Notice tone="busy">{`Looking up ${state.barcode}…`}</Notice>
          ) : null}
          {state.step === 'found' ? (
            <>
              <View style={styles.found}>
                <Dish name={state.product.name} imageUrl={state.product.imageUrl} size={76} />
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{productItemName(state.product)}</AppText>
                  {state.product.size ? (
                    <AppText variant="detail" color="textSecondary">
                      {state.product.size}
                    </AppText>
                  ) : null}
                </View>
              </View>
              <View style={styles.actions}>
                <Button
                  label="Use this product"
                  icon="check"
                  grow
                  onPress={() => done(state.product)}
                />
                <Button label="Scan again" variant="secondary" grow onPress={rescan} />
              </View>
              <OffCredit />
            </>
          ) : null}
          {state.step === 'missing' ? (
            <>
              <AppText center>Open Food Facts doesn’t know barcode {state.barcode} yet.</AppText>
              <View style={styles.actions}>
                <Button label="Scan again" grow onPress={rescan} />
                <Button
                  label="Keep the barcode anyway"
                  variant="secondary"
                  grow
                  onPress={() =>
                    done({
                      barcode: state.barcode,
                      name: '',
                      brand: null,
                      size: null,
                      imageUrl: null,
                    })
                  }
                />
              </View>
            </>
          ) : null}
          {state.step === 'error' ? (
            <>
              <Notice tone="danger">{state.message}</Notice>
              <Button label="Try again" onPress={rescan} />
            </>
          ) : null}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  frameWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: '78%',
    maxWidth: 420,
    aspectRatio: 1.8,
    borderWidth: 6,
    borderRadius: Radius.sheet,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: Radius.sheet,
    borderTopRightRadius: Radius.sheet,
  },
  sheetContent: {
    width: '100%',
    maxWidth: Size.maxContent,
    alignSelf: 'center',
    gap: Space.m,
    padding: Space.xl,
  },
  found: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.l,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.s,
  },
});
