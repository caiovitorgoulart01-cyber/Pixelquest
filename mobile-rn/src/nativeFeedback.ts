import * as Haptics from 'expo-haptics';

class NativeFeedbackEngine {
  muted = false;

  private safe(fn: () => Promise<void>) {
    if (this.muted) return;
    fn().catch(() => {});
  }

  step() {
    // Keep continuous walking silent on the vibration motor so gliding feels smooth and natural
  }

  click() {
    this.safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  }

  dice() {
    this.safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
  }

  slash() {
    this.safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
  }

  crit() {
    this.safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
  }

  enemyHit() {
    this.safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
  }

  miss() {
    this.safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  }

  heal() {
    this.safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
  }

  spell() {
    this.safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
  }

  loot() {
    this.safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
  }

  levelUp() {
    this.safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
  }

  encounter() {
    this.safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
  }

  defeat() {
    this.safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
  }
}

export const nativeFeedback = new NativeFeedbackEngine();
