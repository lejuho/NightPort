# NightPort typed arguments

CLI rc.4 + APK/verifier rc.2; see [release status](RELEASE-STATUS.md).
These JSON values are data, not arbitrary JavaScript expressions.

| kind | Example | Runtime value |
|---|---|---|
| uint64 | `{"kind":"uint64","value":"5"}` | bigint |
| field | `{"kind":"field","value":"5"}` | bigint in runtime Field range |
| boolean | `{"kind":"boolean","value":true}` | boolean |
| bytes | `{"kind":"bytes","hex":"0001feff"}` | Uint8Array |
| string | `{"kind":"string","value":"Hello 안녕"}` | string |
| array | `{"kind":"array","items":[{"kind":"uint64","value":"5"}]}` | Array |
| struct | `{"kind":"struct","fields":{"enabled":{"kind":"boolean","value":true}}}` | plain object |

Nested arrays/structs use the same representations. Decimal integers must be canonical
strings; bytes accept uppercase or lowercase hex (examples use lowercase). Inputs must match compiler metadata and generated
runtime type checks. `inspect/init/doctor/pack` validate supported shapes and constraints;
static success does not prove runtime compatibility or business correctness.

Limits include 16 arguments, 256 nodes, depth 8, array length 64, 32 struct fields,
4096 bytes for byte strings and 4096 UTF-8 bytes for strings. Lone UTF-16 surrogates
and unsafe object field names are rejected. Enum assertions use a separate expected-value
schema; do not substitute assertion `uint`/`enum` objects for input `uint64` objects.

See [typed witnesses](CLI-TYPES.md), [module witnesses](WITNESS-MODULES.md),
[initialization](INITIALIZATION.md), [expected values](ASSERTIONS.md) and
[project CLI](PROJECT-CLI.md). Source input validators are `report-server/typed-inputs.mjs`,
Android `NightPortArguments.kt` and `native-verifier/src/typed_arguments.rs`.
