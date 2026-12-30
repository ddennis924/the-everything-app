import { Redirect } from 'expo-router'

/** The round Ask button needs a page of its own. Nobody sees it, because the button opens Ask over the page you're on. */
export default function AskTab() {
  return <Redirect href="/ask" />
}
