import {
  batch,
  createContext,
  createEffect,
  createSignal,
  ParentProps,
  Show,
  useContext,
} from "solid-js";
import { Button } from "./components/ui/button";
import { OptionsIcon } from "./components/ui/icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "./components/ui/popover";
import { Separator } from "./components/ui/separator";
import { Select, Slider, Spinner } from "./ui";
import { useSocket } from "./Socket";
import { AudioSettings, CameraSettings, VideoSettings } from "./proto/stream";
import {
  Switch,
  SwitchControl,
  SwitchLabel,
  SwitchThumb,
} from "./components/ui/switch";

const resolutions = {
  "720p": [1280, 720],
  "1080p": [1920, 1080],
  "1440p": [2560, 1440],
} as const;

const cameraModes = ["Smooth", "Third Person", "FPFC"];
const micMixModes = ["Combine", "Duck", "Add"];

function makeOptionsContext() {
  const { send, ON_DISCONNECT, ON_MESSAGE } = useSocket();

  const [videoSettings, setVideoSettings] = createSignal<VideoSettings>();
  const [audioSettings, setAudioSettings] = createSignal<AudioSettings>();
  const [cameraSettings, setCameraSettings] = createSignal<CameraSettings>();

  ON_MESSAGE.addListener((message) => {
    switch (message.$case) {
      case "videoSettings":
        setVideoSettings(message.value);
        break;
      case "audioSettings":
        setAudioSettings(message.value);
        break;
      case "cameraSettings":
        setCameraSettings(message.value);
        break;
    }
  });

  ON_DISCONNECT.addListener(() =>
    batch(() => {
      setVideoSettings(undefined);
      setAudioSettings(undefined);
      setCameraSettings(undefined);
    }),
  );

  const sendVideoSettings = () => {
    const settings = videoSettings();
    if (settings)
      send({
        $case: "videoSettings",
        value: settings,
      });
  };
  const sendAudioSettings = () => {
    const settings = audioSettings();
    if (settings)
      send({
        $case: "audioSettings",
        value: settings,
      });
  };
  const sendCameraSettings = () => {
    const settings = cameraSettings();
    if (settings)
      send({
        $case: "cameraSettings",
        value: settings,
      });
  };

  createEffect(sendVideoSettings);
  createEffect(sendAudioSettings);
  createEffect(sendCameraSettings);

  return {
    videoSettings,
    setVideoSettings,
    audioSettings,
    setAudioSettings,
    cameraSettings,
    setCameraSettings,
  };
}

const OptionsContext = createContext<ReturnType<typeof makeOptionsContext>>();

export function OptionsProvider(props: ParentProps) {
  const val = makeOptionsContext();

  return (
    <OptionsContext.Provider value={val}>
      {props.children}
    </OptionsContext.Provider>
  );
}

export const useOptions = () => useContext(OptionsContext)!;

export function OptionsMenu(props: { disabled?: boolean }) {
  const [resolution, setResolution] = createSignal("");

  const {
    videoSettings,
    setVideoSettings,
    audioSettings,
    setAudioSettings,
    cameraSettings,
    setCameraSettings,
  } = useOptions();

  const hasSettings = () =>
    !!videoSettings() && !!audioSettings() && !!cameraSettings();

  const updateVideo = (
    k: keyof VideoSettings,
    value: VideoSettings[typeof k],
  ) => setVideoSettings((v) => v && { ...v, [k]: value });

  const updateAudio = (
    k: keyof AudioSettings,
    value: AudioSettings[typeof k],
  ) => setAudioSettings((v) => v && { ...v, [k]: value });

  const updateCamera = (
    k: keyof CameraSettings,
    value: CameraSettings[typeof k],
  ) => setCameraSettings((v) => v && { ...v, [k]: value });

  const updateCameraPosition = (
    k: keyof NonNullable<CameraSettings["position"]>,
    value: NonNullable<CameraSettings["position"]>[typeof k],
  ) =>
    setCameraSettings(
      (v) =>
        v && v.position && { ...v, position: { ...v.position, [k]: value } },
    );

  createEffect(() => {
    const currW = videoSettings()?.horizontal;
    const currH = videoSettings()?.vertical;
    for (const [str, [w, h]] of Object.entries(resolutions)) {
      if (currW === w && currH === h) {
        setResolution(str);
        break;
      }
    }
  });

  createEffect(() => {
    const str = resolution();
    if (!(str in resolutions)) return;
    const [w, h] = resolutions[str as keyof typeof resolutions];
    setVideoSettings((v) => v && { ...v, horizontal: w, vertical: h });
  });

  const camModeString = () =>
    cameraModes.at(cameraSettings()?.position?.cameraMode ?? 0) ?? "Invalid";
  const setCamModeString = (value: string) =>
    updateCameraPosition("cameraMode", cameraModes.indexOf(value));

  const micMixString = () =>
    micMixModes.at(audioSettings()?.micMix ?? 0) ?? "Invalid";
  const setMicMixString = (value: string) =>
    updateAudio("micMix", micMixModes.indexOf(value));

  return (
    <Popover placement="bottom-end">
      <PopoverTrigger
        as={Button}
        disabled={props.disabled || !hasSettings()}
        class="w-10 p-1"
      >
        <OptionsIcon />
      </PopoverTrigger>
      <PopoverContent class="w-56 flex flex-col gap-4">
        <Show
          when={hasSettings()}
          fallback={
            <div class="w-full h-16 flex justify-center items-center">
              <Spinner size={8} />
            </div>
          }
        >
          <Select
            name="Resolution"
            value={resolution()}
            onChange={setResolution}
            options={Object.keys(resolutions)}
          />
          <Slider
            name="Bitrate"
            value={videoSettings()?.bitrate}
            onChange={(v) => updateVideo("bitrate", v)}
            min={1000}
            max={20000}
            step={1000}
            label={(val) => `${val} kbps`}
          />
          <Slider
            name="FPS"
            value={cameraSettings()?.fps}
            onChange={(v) => updateCamera("fps", v)}
            min={10}
            max={90}
            step={5}
          />
          <Slider
            name="FOV"
            value={cameraSettings()?.fov}
            onChange={(v) => updateCamera("fov", v)}
            min={50}
            max={100}
          />
          <Separator />
          <Slider
            name="Smoothness"
            value={cameraSettings()?.position?.smoothness}
            onChange={(v) => updateCameraPosition("smoothness", v)}
            min={0}
            max={2}
            step={0.1}
            label={(val) => val.toFixed(1)}
          />
          <Switch
            checked={audioSettings()?.mic}
            onChange={(v) => updateAudio("mic", v)}
          >
            <SwitchControl>
              <SwitchThumb />
            </SwitchControl>
            <SwitchLabel>Mic Audio</SwitchLabel>
          </Switch>
          <Select
            name="Camera Mode"
            value={camModeString()}
            onChange={setCamModeString}
            options={cameraModes}
          />
          <Separator />
          <Slider
            name="Game Volume"
            value={audioSettings()?.gameVolume}
            onChange={(v) => updateAudio("gameVolume", v)}
            min={0}
            max={2}
            step={0.1}
            label={(val) => val.toFixed(1)}
          />
          <Slider
            name="Mic Volume"
            value={audioSettings()?.micVolume}
            onChange={(v) => updateAudio("micVolume", v)}
            min={0}
            max={2}
            step={0.1}
            label={(val) => val.toFixed(1)}
          />
          <Slider
            name="Mic Threshold"
            value={audioSettings()?.micThreshold}
            onChange={(v) => updateAudio("micThreshold", v)}
            min={0}
            max={2}
            step={0.1}
            label={(val) => val.toFixed(1)}
          />
          <Select
            name="Mic Mixing"
            value={micMixString()}
            onChange={setMicMixString}
            options={micMixModes}
          />
        </Show>
      </PopoverContent>
    </Popover>
  );
}
