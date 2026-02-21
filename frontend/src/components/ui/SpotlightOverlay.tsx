import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';

const SpotlightOverlay = () => {
  return (
    // pointerEvents="none" is CRITICAL. 
    // It allows you to touch/drag the map underneath the overlay.
    <View style={styles.container} pointerEvents="none">
      <View style={styles.spotlight} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject, // Covers the whole screen
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000, // Stays on top
    elevation: 10, // For Android
  },
  spotlight: {
    // 1. SIZE: We fix the size to 300x300. 
    // If you want it bigger, increase these two numbers EQUALLY.
    width: 300, 
    height: 300, 

    // 2. CIRCLE: BorderRadius must be half of width/height (300 / 2 = 150)
    borderRadius: 150, 

    // 3. TRANSPARENT CENTER: This is the "hole"
    backgroundColor: 'transparent',

    // 4. THE DARK OVERLAY: We use a massive border to cover the rest of the screen.
    borderWidth: 2000, // Big enough to cover any phone screen
    borderColor: 'rgba(0, 0, 0, 0.7)', // 70% opacity black. Works in Light Mode too.
  },
});

export default SpotlightOverlay;