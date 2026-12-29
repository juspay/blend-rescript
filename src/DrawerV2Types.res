// #190: compatibility re-exports — these identities moved to another module when a
// dependency cycle merged this home. Old `DrawerV2Types.<name>` annotations keep resolving, and enum constructors with them (#241).
type customEvent = HighchartsSharedSharedTypes.customEvent
