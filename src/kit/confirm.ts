import { Alert } from 'react-native'

/** The iPhone's own “are you sure” alert. */
export const confirm = (title: string, message: string, action: string, onConfirm: () => void) =>
  Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: action, style: 'destructive', onPress: onConfirm }])
