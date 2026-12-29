type props = {
  size: SelectV2Types.selectV2Size2,
  selected: string,
  label: string,
  name: string,
  placeholder: string,
  required: bool,
  valueLabelMap: Dict.t<string>,
  @as("open") open_: bool,
  menuId?: string,
  popupRole?: MultiSelectV2Types.multiSelectV2PopupRole,
  slot?: React.element,
  variant: SelectV2Types.selectV2Variant2,
  isSmallScreenWithLargeSize: bool,
  isItemSelected: bool,
  singleSelectTokens: HighchartsSharedSharedTypes.singleSelectV2TokensType,
  inline?: bool,
  error?: bool,
  disabled?: bool,
  triggerDimensions?: HighchartsSharedSharedTypes.selectV2TriggerDimensions,
  singleSelectGroupPosition?: ButtonTypes.buttonButtonGroupPosition,
  borderRadius?: string,
  borderRight?: string,
}

@module("@juspay/blend-design-system")
external make: React.component<props> = "SingleSelectV2Trigger"
