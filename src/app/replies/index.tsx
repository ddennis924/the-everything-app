import Page from '../../apps/replies/Page'
import { openAsk, TabBar } from '../../kit/nav'

export default () => (
  <>
    <Page />
    <TabBar right={[{ icon: 'bubble.left', label: 'Ask', onPress: openAsk }]} />
  </>
)
