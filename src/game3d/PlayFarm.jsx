import FarmScene from './FarmScene'
import HUDOverlay from './components/HUDOverlay'
import LoadingScreen from './components/LoadingScreen'

// Fetch the interactive controls alongside the scene only on playable routes.
export default function PlayFarm(props) {
  return <FarmScene {...props} HUDOverlay={HUDOverlay} LoadingScreen={LoadingScreen} />
}
