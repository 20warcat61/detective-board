import Background from "./Background";
import { IS_BACKGROUND } from "./constants";
import Panel from "./ui/Panel";

export default function App() {
  return IS_BACKGROUND ? <Background /> : <Panel />;
}
