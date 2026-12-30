import Page from '../../apps/bingo/Page'
import { openAsk, TabBar } from '../../kit/nav'

export default () => <><Page /><TabBar right={[{ icon: 'bubble.left', label: 'Ask', onPress: openAsk }]} /></>
