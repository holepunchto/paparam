'use strict'
const test = require('brittle')
const {
  header,
  command,
  hiddenCommand,
  flag,
  hiddenFlag,
  arg,
  argv,
  rest,
  footer,
  summary,
  description,
  sloppy,
  bail,
  validate
} = require('./')

// Bare.argv is readOnly so skip the tests that try to modify
const skipIfBare = typeof Bare !== 'undefined'

test('command creation', (t) => {
  const cmd = command('test')
  t.plan(2)
  t.is(cmd.name, 'test')
  t.execution(() => cmd.parse([]))
})

test('command with description(text)', (t) => {
  const desc = 'Test command description'
  const cmd = command('test', description(desc))
  t.plan(2)
  t.is(cmd.description, desc)
  t.execution(() => cmd.parse([]))
})

test('command with description`text`', (t) => {
  const cmd = command(
    'test',
    description`
      Test
        command
          description
  `
  )
  t.plan(2)
  const desc = `Test
  command
    description`
  t.is(cmd.description, desc)
  t.execution(() => cmd.parse([]))
})

test('command with boolean flag', (t) => {
  const cmd = command('test', flag('--flag', 'Test flag'))
  t.plan(1)
  cmd.parse(['--flag'])
  t.ok(cmd.flags.flag)
})

test('command with boolean flag (not set)', (t) => {
  const cmd = command('test', flag('--flag', 'Test flag'))
  t.plan(1)
  cmd.parse([])
  t.is(cmd.flags.flag, false)
})

test('command with boolean flag with default value', (t) => {
  const cmd = command('test', flag('--flag', 'Test flag').default(true))
  t.plan(1)
  cmd.parse(['--flag'])
  t.ok(cmd.flags.flag)
})

test('command with boolean flag with default value (not set)', (t) => {
  const cmd = command('test', flag('--flag', 'Test flag').default(true))
  t.plan(1)
  cmd.parse([])
  t.is(cmd.flags.flag, true)
})

test('command with string flag', (t) => {
  const cmd = command('test', flag('--flag [val] ', 'Test flag'))
  t.plan(1)
  cmd.parse(['--flag', 'val'])
  t.is(cmd.flags.flag, 'val')
})

test('command with string flag (no val)', (t) => {
  const cmd = command('test', flag('--flag [val] ', 'Test flag'))
  t.plan(1)
  cmd.parse(['--flag'])
  t.is(cmd.flags.flag, undefined)
})

test('command with string flag (not set)', (t) => {
  const cmd = command('test', flag('--flag [val] ', 'Test flag'))
  t.plan(1)
  cmd.parse([])
  t.is(cmd.flags.flag, undefined)
})

test('command with string flag with default value', (t) => {
  const cmd = command('test', flag('--flag [val] ', 'Test flag').default('default-val'))
  t.plan(1)
  cmd.parse(['--flag', 'val'])
  t.is(cmd.flags.flag, 'val')
})

test('command with string flag with default value (no val)', (t) => {
  const cmd = command('test', flag('--flag [val] ', 'Test flag').default('default-val'))
  t.plan(1)
  cmd.parse(['--flag'])
  t.is(cmd.flags.flag, 'default-val')
})

test('command with string flag with default value (not set)', (t) => {
  const cmd = command('test', flag('--flag [val] ', 'Test flag').default('default-val'))
  t.plan(1)
  cmd.parse([])
  t.is(cmd.flags.flag, 'default-val')
})

test('command with string multiple flag', (t) => {
  const cmd = command('test', flag('--flag [val] ', 'Test flag').multiple())
  t.plan(3)
  cmd.parse(['--flag', 'val'])
  t.alike(cmd.flags.flag, ['val'])
  cmd.parse(['--flag', 'val', '--flag', 'val2'])
  t.alike(cmd.flags.flag, ['val', 'val2'])
  cmd.parse(['--flag', 'val', '--flag=val2'])
  t.alike(cmd.flags.flag, ['val', 'val2'])
})

test('command with string flag with valid choice', (t) => {
  const cmd = command('test', flag('--flag [val] ', 'Test flag').choices(['val1', 'val2', 'val3']))
  t.plan(1)

  cmd.parse(['--flag', 'val2'])
  t.is(cmd.flags.flag, 'val2')
})

test('command with string flag with invalid choice', (t) => {
  const cmd = command('test', flag('--flag [val] ', 'Test flag').choices(['val1', 'val2', 'val3']))
  t.plan(1)

  t.exception(() => cmd.parse(['--flag', 'val4']), /INVALID_FLAG: flag/)
})

test('command with aliased flag', (t) => {
  const cmd = command('test', flag('--flag|-f', 'Test flag'))
  t.plan(1)
  cmd.parse(['-f'])
  t.ok(cmd.flags.flag)
})

test('command with <required> argument', (t) => {
  const cmd = command('test', arg('<arg>', 'Test argument'))
  t.plan(2)
  cmd.parse(['val'])
  t.is(cmd.args.arg, 'val')
  t.is(cmd.indices.args.arg, 0)
})

test('command with <required> arg but omitted', (t) => {
  t.plan(2)
  const cmd = command('test', flag('-l', 'test flag'), arg('<arg>', 'Test argument'))
  t.exception(() => cmd.parse([]), /MISSING_ARG: <arg>/)
  t.exception(() => cmd.parse(['-l']), /MISSING_ARG: <arg>/)
})

test('subcommand with <required> arg but omitted', (t) => {
  t.plan(3)
  const cmd = command(
    'parent',
    command('test', flag('-l', 'test flag'), arg('<arg>', 'Test argument'))
  )
  t.exception(() => cmd.parse(['test']), /MISSING_ARG: <arg>/)
  t.exception(() => cmd.parse(['test', '-l']), /MISSING_ARG: <arg>/)
  t.is(cmd.parse(['test', '--help'], { silent: true }), null)
})

test('command with [optional] arg and <required> arg but omitted', (t) => {
  t.plan(2)
  const cmd = command(
    'test',
    flag('-l', 'test flag'),
    arg('[opt]', 'optional arg'),
    arg('<arg>', 'Test argument')
  )
  t.exception(() => cmd.parse(['opt']), /MISSING_ARG: <arg>/)
  t.exception(() => cmd.parse(['-l']), /MISSING_ARG: <arg>/)
})

test('command with [optional] arg that is omitted', (t) => {
  t.plan(2)
  const cmd = command('test', flag('-l', 'test flag'), arg('[opt]', 'optional arg'))
  t.execution(() => cmd.parse([]))
  t.execution(() => cmd.parse(['-l']))
})

test('command with rest arguments', (t) => {
  const cmd = command('test', arg('<arg>', 'Test argument'), rest('...rest', 'rest arguments'))
  cmd.parse(['val', 'some', 'more'])
  t.plan(6)
  t.is(cmd.args.arg, 'val')
  t.alike(cmd.positionals, ['val'])
  t.alike(cmd.rest, ['some', 'more'])
  t.is(cmd.indices.args.arg, 0)
  t.alike(cmd.indices.positionals, [0])
  t.is(cmd.indices.rest, 1)
})

test('command with flags, rest arguments but no args', (t) => {
  const cmd = command('test', flag('-l', 'test flag'), rest('...rest', 'rest arguments'))
  cmd.parse(['-l', 'val', 'some', 'more'])
  t.plan(3)
  t.ok(cmd.flags.l)
  t.alike(cmd.rest, ['val', 'some', 'more'])
  t.is(cmd.indices.rest, 1)
})

test('command with flags & rest arguments swallows flags after first rest arg', (t) => {
  const cmd = command(
    'test',
    flag('--flag', 'Test argument'),
    flag('--other', 'Other Test argument'),
    rest('...rest', 'rest arguments')
  )
  cmd.parse(['--flag', 'val', 'some', 'more', '--other'])
  t.plan(6)
  t.ok(cmd.flags.flag)
  t.ok(!cmd.flags.other)
  t.alike(cmd.rest, ['val', 'some', 'more', '--other'])
  t.is(cmd.indices.flags.flag, 0)
  t.is(cmd.indices.flags.other, undefined)
  t.is(cmd.indices.rest, 1)
})

test('command with header', (t) => {
  const hd = 'Test command header'
  const cmd = command('test', header(hd))
  t.plan(1)
  t.is(cmd.header, hd)
})

test('command with footer', (t) => {
  const ft = 'Test command footer'
  const cmd = command('test', footer(ft))
  t.plan(1)
  t.is(cmd.footer, ft)
})

test('command parsing', (t) => {
  const cmd = command('test', flag('--flag|-f', 'Test flag'), arg('<arg>', 'Test argument'))
  const input = ['argumentValue', '-f']
  cmd.parse(input)
  t.plan(2)
  t.ok(cmd.flags.flag, 'Flag should be recognized and set')
  t.is(cmd.args.arg, 'argumentValue')
})

test('default error on unknown rest', (t) => {
  const cmd = command('upload')
  const input = ['rest1', 'rest2', 'rest3']
  t.plan(1)
  t.exception(() => cmd.parse(input), /UNKNOWN_ARG: rest1 rest2 rest3/)
})

test('default error on unknown flag', (t) => {
  const cmd = command('stage', flag('--dry-run', 'Performs a dry run'))
  const input = ['--dry-run', '--fake-flag']
  t.plan(1)
  t.exception(() => cmd.parse(input), /UNKNOWN_FLAG: fake-flag/)
})

test('default error on unknown argument', (t) => {
  const cmd = command('upload', arg('<file>', 'File'))
  const input = ['file.txt', 'extra.txt']
  t.plan(1)
  t.exception(() => cmd.parse(input), /UNKNOWN_ARG: extra.txt/)
})

test('command opts - flags sloppy mode, no bail on unknown string flag', (t) => {
  const cmd = command(
    'stage',
    flag('--dry-run', 'Performs a dry run'),
    arg('<link>', 'App link key'),
    sloppy({ flags: true })
  )
  const input = ['--unknown-flag', 'val', 'pear://link']
  t.plan(1)
  t.execution(() => {
    cmd.parse(input)
  })
})

test('command opts - flags sloppy mode, will parse valueless unknown flag into value undefined', (t) => {
  t.plan(2)
  const cmd = command(
    'stage',
    flag('--dry-run', 'Performs a dry run'),
    sloppy({ flags: true }),
    function (cmd) {
      t.ok(Object.hasOwn(cmd.flags, 'unknown-flag'))
      t.is(cmd.flags['unknown-flag'], undefined)
    }
  )
  const input = ['--unknown-flag']

  cmd.parse(input)
})

test('command opts - args sloppy mode, no bail on unknown', (t) => {
  const cmd = command(
    'stage',
    flag('--dry-run', 'Performs a dry run'),
    arg('<link>', 'App link key'),
    sloppy({ args: true })
  )
  const input = ['linkarg', 'extraarg']
  t.plan(2)
  t.execution(() => {
    cmd.parse(input)
  })
  t.is(cmd.positionals[1], 'extraarg')
})

test('command opts - bail (custom function, non-throwing)', (t) => {
  const cmd = command(
    'test',
    flag('--required', 'A required flag'),
    bail((bail) => `error happened: ${bail.reason}\n${cmd.usage()}`)
  )

  const input = ['--unknown-flag']
  const expected = `error happened: UNKNOWN_FLAG
test [flags]

Flags:
  --required   A required flag
  --help|-h    Show help
`
  t.plan(2)
  t.is(cmd.parse(input), null)
  t.is(cmd.bailed.output, expected)
})

test('command opts - bail (custom function, throwing)', (t) => {
  const cmd = command(
    'test',
    flag('--required', 'A required flag'),
    bail(() => {
      throw new Error('bAiL')
    })
  )
  const input = ['--unknown-flag']
  t.plan(2)
  t.exception(() => cmd.parse(input))
  t.is(cmd.bailed.error.message, 'bAiL')
})

test('validate conflict flags', (t) => {
  const description = 'flag1 and flag2 cannot be used together'
  const cmd = command(
    'test',
    flag('--flag1'),
    flag('--flag2'),
    validate((p) => !(p.flags.flag1 && p.flags.flag2), description)
  )
  const input = ['--flag1', '--flag2']
  t.plan(2)
  t.exception(() => cmd.parse(input))
  t.ok(cmd.bailed.error.message.includes(description))
})

test('command composition w/ runner ', (t) => {
  t.plan(9)
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    header('Header text'),
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--bare', 'Do not apply any warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    footer('Footer text'),
    function (cmd) {
      t.ok(cmd, 'Runner function should be executed with args')
      t.ok(cmd.flags.dryRun, 'Dry run flag should be true')
      t.ok(cmd.flags.bare, 'Bare flag should be true')
      t.is(cmd.args.link, 'pear://example', 'Link argument should be correctly parsed')
      t.is(cmd.rest.length, 2, 'Rest arguments correctly parsed')
      t.is(cmd.indices.flags.dryRun, 0)
      t.is(cmd.indices.flags.bare, 1)
      t.is(cmd.indices.args.link, 2)
      t.is(cmd.indices.rest, 3)
    }
  )

  const input = ['--dry-run', '--bare', 'pear://example', 'app', 'args']
  cmd.parse(input)
})

test('boolean flags contain default false value', (t) => {
  t.plan(4)
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    header('Header text'),
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--bare', 'Do not apply any warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    footer('Footer text'),
    function (cmd) {
      t.ok(cmd.flags.dryRun, 'Dry run flag should be true')
      t.not(cmd.flags.bare, 'Bare flag should be false')
      t.is(cmd.indices.flags.dryRun, 0)
      t.is(cmd.indices.flags.bare, undefined)
    }
  )

  const input = ['--dry-run', 'pear://example', 'app', 'args']
  cmd.parse(input)
})

test('--no- prefixed boolean flags contain default true value', (t) => {
  t.plan(4)
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    header('Header text'),
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--no-bare', 'Do not not apply any warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    footer('Footer text'),
    function (cmd) {
      t.ok(cmd.flags.dryRun, 'Dry run flag should be true')
      t.ok(cmd.flags.bare, 'Bare flag should be true')
      t.is(cmd.indices.flags.dryRun, 0)
      t.is(cmd.indices.flags.bare, undefined)
    }
  )

  const input = ['--dry-run', 'pear://example', 'app', 'args']
  cmd.parse(input)
})

test('--no- prefixed boolean flag definition', (t) => {
  t.plan(1)
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    header('Header text'),
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--no-bare', 'Do not not apply any warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    footer('Footer text'),
    function (cmd) {
      t.is(cmd.flags.bare, false, 'bare flag should be false')
    }
  )

  const input = ['--no-bare', 'pear://example', 'app', 'args']
  cmd.parse(input)
})

test('--no- prefixed boolean flag, not --no- prefixed definition', (t) => {
  t.plan(1)
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    header('Header text'),
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--bare', 'apply warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    footer('Footer text'),
    function (cmd) {
      t.is(cmd.flags.bare, false, 'bare flag should be false')
    }
  )

  const input = ['--no-bare', 'pear://example', 'app', 'args']
  cmd.parse(input)
})

test('string flag [optional] and provided', (t) => {
  t.plan(1)
  const cmd = command('stage', flag('--some [flag]', 'some flag'), function (cmd) {
    t.is(cmd.flags.some, 'value')
  })

  const input = ['--some', 'value']
  cmd.parse(input)
})

test('string flag <required> and provided', (t) => {
  t.plan(1)
  const cmd = command('stage', flag('--some <flag>', 'some flag'), function (cmd) {
    t.is(cmd.flags.some, 'value')
  })
  cmd.parse(['--some', 'value'])
})

test('string flag <required> but omitted', (t) => {
  t.plan(1)
  const cmd = command('stage', flag('--some <flag>', 'some flag'), function (cmd) {
    /* empty */
  })

  t.exception(() => cmd.parse(['--some']), 'INVALID_FLAG')
})

test('string flag [optional] and omitted', (t) => {
  t.plan(1)
  const cmd = command('stage', flag('--some [flag]', 'some flag'), function (cmd) {
    t.is(cmd.flags.some, undefined)
  })

  const input = ['--some']
  cmd.parse(input)
})

test('string flag w/ alias [optional] and provided', (t) => {
  t.plan(1)
  const cmd = command('stage', flag('--some, -s [flag]', 'some flag'), function (cmd) {
    t.is(cmd.flags.some, 'value')
  })

  const input = ['--some', 'value']
  cmd.parse(input)
})

test('string flag w/ alias <required> and provided', (t) => {
  t.plan(1)
  const cmd = command('stage', flag('--some, -s <flag>', 'some flag'), function (cmd) {
    t.is(cmd.flags.some, 'value')
  })
  cmd.parse(['--some', 'value'])
})

test('string flag w/ alias <required> but omitted', (t) => {
  t.plan(1)
  const cmd = command('stage', flag('--some, -s <flag>', 'some flag'), function (cmd) {
    /* empty */
  })

  t.exception(() => cmd.parse(['--some']), 'INVALID_FLAG')
})

test('string flag w/ alias [optional] and omitted', (t) => {
  t.plan(1)
  const cmd = command('stage', flag('--some, -s [flag]', 'some flag'), function (cmd) {
    t.is(cmd.flags.some, undefined)
  })

  const input = ['--some']
  cmd.parse(input)
})

test('nested command composition w/ subrunner', (t) => {
  t.plan(9)
  const head = header('Header text')
  const foot = footer('Footer text')
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    head,
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--bare', 'Do not apply any warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    foot,
    function (cmd) {
      t.ok(cmd, 'Runner function should be executed with args')
      t.ok(cmd.flags.dryRun, 'Dry run flag should be true')
      t.ok(cmd.flags.bare, 'Bare flag should be true')
      t.is(cmd.args.link, 'pear://example', 'Link argument should be correctly parsed')
      t.is(cmd.rest.length, 2, 'Rest arguments correctly parsed')
      t.is(cmd.indices.flags.dryRun, 1)
      t.is(cmd.indices.flags.bare, 2)
      t.is(cmd.indices.args.link, 3)
      t.is(cmd.indices.rest, 4)
    }
  )

  const app = command('pear', head, cmd, foot)

  const input = ['stage', '--dry-run', '--bare', 'pear://example', 'app', 'args']
  app.parse(input)
})

test('argv() returns process argv', { skip: skipIfBare }, (t) => {
  const original = process.argv
  t.teardown(() => {
    process.argv = original
  })
  const injected = ['program', 'entry', '--dry-run', '--bare', 'pear://example', 'app', 'args']
  process.argv = injected
  t.plan(1)
  t.alike(argv(), injected.slice(2))
})

test('command parse argv defaults to program argv', { skip: skipIfBare }, (t) => {
  t.plan(5)
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    header('Header text'),
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--bare', 'Do not apply any warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    footer('Footer text'),
    function (cmd) {
      t.ok(cmd, 'Runner function should be executed with args')
      t.ok(cmd.flags.dryRun, 'Dry run flag should be true')
      t.ok(cmd.flags.bare, 'Bare flag should be true')
      t.is(cmd.args.link, 'pear://example', 'Link argument should be correctly parsed')
      t.is(cmd.rest.length, 2, 'Rest arguments correctly parsed')
    }
  )
  const original = process.argv
  t.teardown(() => {
    process.argv = original
  })
  const injected = ['program', 'entry', '--dry-run', '--bare', 'pear://example', 'app', 'args']
  process.argv = injected
  cmd.parse()
})

test('Command overview', (t) => {
  const head = header('Header text')
  const foot = footer('Footer text')
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    head,
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--bare', 'Do not apply any warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    foot
  )

  const app = command('pear', head, cmd, foot)
  const expected = `Header text

  pear stage ~ stage pear app

Footer text
`
  t.plan(1)
  t.is(app.overview(), expected)
})

test('Command overview full', (t) => {
  const head = header('Header text')
  const foot = footer('Footer text')
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    head,
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--bare', 'Do not apply any warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    foot
  )

  const app = command('pear', head, cmd, foot)
  const expected = `Header text

  pear stage [flags] <link> [app-args...]

  stage pear app

  more info about staging pear app

  Arguments:
    <link>          App link key
    [app-args...]   Any args passed after the link are passed to the app

  Flags:
    --dry-run|-d    View the changes without applying them
    --bare          Do not apply any warmup
    --help|-h       Show help


Footer text
`
  t.plan(1)
  t.is(app.overview({ full: true }), expected)
})

test('Command usage', (t) => {
  const head = header('Header text')
  const foot = footer('Footer text')
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    head,
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--bare', 'Do not apply any warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    foot
  )

  const expected = `stage [flags] <link> [app-args...]

stage pear app

more info about staging pear app

Arguments:
  <link>          App link key
  [app-args...]   Any args passed after the link are passed to the app

Flags:
  --dry-run|-d    View the changes without applying them
  --bare          Do not apply any warmup
  --help|-h       Show help
`
  t.plan(1)
  t.is(cmd.usage(), expected)
})

test('Command help', (t) => {
  const head = header('Header text')
  const foot = footer('Footer text')
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    head,
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--bare', 'Do not apply any warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    foot
  )

  const expected = `Header text

  stage [flags] <link> [app-args...]

  stage pear app

  more info about staging pear app

  Arguments:
    <link>          App link key
    [app-args...]   Any args passed after the link are passed to the app

  Flags:
    --dry-run|-d    View the changes without applying them
    --bare          Do not apply any warmup
    --help|-h       Show help

Footer text
`
  t.plan(1)
  t.is(cmd.help(), expected)
})

test('hiddenFlag', (t) => {
  const head = header('Header text')
  const foot = footer('Footer text')
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    head,
    flag('--dry-run|-d', 'View the changes without applying them'),
    hiddenFlag('--bare'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    foot
  )

  const expected = `Header text

  stage [flags] <link> [app-args...]

  stage pear app

  more info about staging pear app

  Arguments:
    <link>          App link key
    [app-args...]   Any args passed after the link are passed to the app

  Flags:
    --dry-run|-d    View the changes without applying them
    --help|-h       Show help

Footer text
`
  t.plan(2)
  t.is(cmd.help(), expected)
  t.is(cmd.parse(['--bare', 'pear://link']).flags.bare, true)
})

test('Command usage subcommand', (t) => {
  const head = header('Header text')
  const foot = footer('Footer text')
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    head,
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--bare', 'Do not apply any warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    foot
  )

  const app = command('pear', head, cmd, foot)

  const expected = `pear stage [flags] <link> [app-args...]

stage pear app

more info about staging pear app

Arguments:
  <link>          App link key
  [app-args...]   Any args passed after the link are passed to the app

Flags:
  --dry-run|-d    View the changes without applying them
  --bare          Do not apply any warmup
  --help|-h       Show help
`
  t.plan(1)
  t.is(app.usage('stage'), expected)
})

test('Command help subcommand', (t) => {
  const head = header('Header text')
  const foot = footer('Footer text')
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    head,
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--bare', 'Do not apply any warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    foot
  )

  const app = command('pear', head, cmd, foot)

  const expected = `pear stage [flags] <link> [app-args...]

stage pear app

more info about staging pear app

Arguments:
  <link>          App link key
  [app-args...]   Any args passed after the link are passed to the app

Flags:
  --dry-run|-d    View the changes without applying them
  --bare          Do not apply any warmup
  --help|-h       Show help
`
  t.plan(1)
  t.is(app.usage('stage'), expected)
})

test('Command help unknown subcommand', (t) => {
  const head = header('Header text')
  const foot = footer('Footer text')
  const cmd = command(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    head,
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--bare', 'Do not apply any warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    foot
  )

  const app = command('pear', head, cmd, foot)

  t.plan(1)
  t.exception(() => app.usage('unknown'), /UNKNOWN_ARG: unknown/)
})

test('subcommand subcommand', (t) => {
  t.plan(6)
  const head = header('Header text')
  const foot = footer('Footer text')
  const sub = command('sub', summary('subcmd'), flag('--some [args]', 'some flag'), function () {
    t.ok(cmd, 'Runner function should be executed with args')
    t.ok(cmd.flags.dryRun, 'Dry run flag should be true')
    t.ok(cmd.flags.bare, 'Bare flag should be true')
    t.is(sub.flags.some, 'args')
  })
  const cmd = command(
    'stage',
    sub,
    summary('stage pear app'),
    description('more info about staging pear app'),
    head,
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--bare', 'Do not apply any warmup'),
    foot
  )

  const app = command('pear', head, command('another', arg('<reqd> [optl]')), cmd, foot)

  const input = ['stage', '--dry-run', '--bare', 'sub', '--some', 'args']
  app.parse(input)
  const expectedUsage = `pear stage [flags] [command]

stage pear app

more info about staging pear app

Flags:
  --dry-run|-d   View the changes without applying them
  --bare         Do not apply any warmup
  --help|-h      Show help

Commands:
  sub            subcmd
`
  const expectedOverview = `Header text

  pear another [flags] <reqd> [optl]

  Arguments:
    <reqd> [optl]

  Flags:
    --help|-h   Show help

  pear stage [flags] [command]

  stage pear app

  more info about staging pear app

  Flags:
    --dry-run|-d   View the changes without applying them
    --bare         Do not apply any warmup
    --help|-h      Show help

  Commands:
    sub            subcmd


Footer text
`
  t.is(app.usage('stage'), expectedUsage)
  t.is(app.overview({ full: true }), expectedOverview)
})

test('hiddenCommand', (t) => {
  t.plan(2)
  const head = header('Header text')
  const foot = footer('Footer text')
  const cmd = hiddenCommand(
    'stage',
    summary('stage pear app'),
    description('more info about staging pear app'),
    head,
    flag('--dry-run|-d', 'View the changes without applying them'),
    flag('--bare', 'Do not apply any warmup'),
    arg('<link>', 'App link key'),
    rest('[app-args...]', 'Any args passed after the link are passed to the app'),
    foot
  )

  const app = command('pear', head, cmd, command('another', summary('one')), foot)
  const expectedOverview = `Header text

  pear another ~ one

Footer text
`

  t.is(app.overview(), expectedOverview)

  const expectedUsage = `pear [flags] [command]

Flags:
  --help|-h   Show help

Commands:
  another     one
`

  t.is(app.usage(), expectedUsage)
})

test('subcommand parent', (t) => {
  const sub = command('release')
  const cmd = command('gc', sub)
  command('pear', cmd)
  t.plan(2)
  t.is(sub.parent.name, 'gc', 'Subcommand parent')
  t.is(cmd.parent.name, 'pear', 'Command parent')
})

test('subcommand parent flag', (t) => {
  const sub = command('release')
  const cmd = command('gc', sub, flag('--flag', 'Test flag'))
  command('pear', cmd)
  t.plan(1)
  cmd.parse(['--flag'])
  t.ok(sub.parent.flags.flag, 'Parent flags from subcommand')
})

test('command with rest flags and args', (t) => {
  const cmd = command(
    'test',
    arg('<arg>', 'Test argument'),
    rest('...rest', 'rest arguments'),
    sloppy({ flags: true })
  )
  t.plan(3)
  cmd.parse(['val', '--flag-a', '--flag-b', 'rest-arg'])
  t.alike(cmd.rest, ['--flag-a', '--flag-b', 'rest-arg'])
  t.is(cmd.indices.args.arg, 0)
  t.is(cmd.indices.rest, 1)
})

test('command with empty rest', (t) => {
  const cmd = command(
    'test',
    arg('<arg>', 'Test argument'),
    rest('...rest', 'rest arguments'),
    sloppy({ flags: true })
  )
  t.plan(3)
  cmd.parse(['val'])
  t.alike(cmd.rest, [])
  t.is(cmd.indices.args.arg, 0)
  t.is(cmd.indices.rest, 1)
})

test('command with own flags, rest flags, and args', (t) => {
  const cmd = command(
    'test',
    flag('--flag-a'),
    arg('<arg>', 'Test argument'),
    rest('...rest', 'rest arguments')
  )
  t.plan(2)
  cmd.parse(['--flag-a', 'val', '--flag-b', 'rest-arg'])
  t.alike(cmd.rest, ['--flag-b', 'rest-arg'])
  t.is(cmd.indices.rest, 2)
})

test('command with invalid flags, rest flags, and args', (t) => {
  const cmd = command('test', arg('<arg>', 'Test argument'), rest('...rest', 'rest arguments'))
  t.plan(1)
  t.exception(() => cmd.parse(['--flag-a', 'val', '--flag-b', 'rest-arg']), /UNKNOWN_FLAG: flag-a/)
})

test('hyphenated-flag is parsed camelCase, with "true" value, no kebab-case', (t) => {
  t.plan(2)
  const cmd = command('test', flag('--hyphenated-flag', 'Hyphenated flag'), function (cmd) {
    t.ok(cmd.flags.hyphenatedFlag, 'hyphenatedFlag should be true')
    t.is(cmd.flags['hyphenated-flag'], undefined, 'hyphenated-flag should not be kebab-case')
  })

  const input = ['--hyphenated-flag']
  cmd.parse(input)
})

test('hyphenated-flag is parsed camelCase, with default "false" value, no kebab-case', (t) => {
  t.plan(2)
  const cmd = command(
    'test',
    flag('--flag', 'Simple flag'),
    flag('--hyphenated-flag', 'Hyphenated flag'),
    function (cmd) {
      t.absent(cmd.flags.hyphenatedFlag, 'hyphenatedFlag should be false')
      t.is(cmd.flags['hyphenated-flag'], undefined, 'hyphenated-flag should not be kebab-case')
    }
  )

  const input = ['--flag']
  cmd.parse(input)
})

test('correct boolean value of flag aliases', (t) => {
  t.plan(8)
  const cmd = command(
    'test',
    flag('--flag|-f', 'Test flag'),
    flag('--another-flag|-a', 'Test flag'),
    function (cmd) {
      t.ok(cmd.flags.f, 'Flag alias has correct boolean value')
      t.ok(cmd.flags.flag, 'Flag has correct boolean value')
      t.ok(!cmd.flags.a, 'Unused flag has correct boolean value')
      t.ok(!cmd.flags['another-flag'], 'Unused flag has correct boolean value')
    }
  )

  const input = ['--flag']
  cmd.parse(input)

  const aliasInput = ['-f']
  cmd.parse(aliasInput)
})

test('correct non-boolean value of flag aliases', (t) => {
  t.plan(4)
  const cmd = command('test', flag('--flag|-f [val] ', 'Test flag'), function (cmd) {
    t.is(cmd.flags.f, 'val', 'Flag alias has correct value')
    t.is(cmd.flags.flag, 'val', 'Flag has correct value')
  })

  const input = ['--flag', 'val']
  cmd.parse(input)

  const aliasInput = ['-f', 'val']
  cmd.parse(aliasInput)
})

test('async parse error handling', async (t) => {
  t.plan(2)
  const cmd = command(
    'stage',
    flag('--dry-run', 'Performs a dry run'),
    arg('<link>', 'App link key'),
    sloppy({ flags: true }),
    async function () {
      await Promise.resolve()
      throw new Error('test')
    }
  )
  const input = ['--dry-run', 'pear://link']

  t.execution(() => cmd.parse(input))
  await t.exception(() => cmd.running, new Error('test'))
})

test('sync parse error handling', (t) => {
  t.plan(1)
  const cmd = command(
    'stage',
    flag('--dry-run', 'Performs a dry run'),
    arg('<link>', 'App link key'),
    sloppy({ flags: true }),
    function () {
      throw new Error('test')
    }
  )
  const input = ['--dry-run']

  t.exception(() => cmd.parse(input, { sync: true }), new Error('test'))
})

test('command with aliased flag and double dash', (t) => {
  const cmd = command('test', flag('--flag|-f', 'Test flag'))
  t.plan(1)
  t.exception(() => cmd.parse(['--f']), /UNKNOWN_FLAG: f/)
})

test('args sloppy mode, no bail', (t) => {
  t.plan(5)
  const cmd = command('test', sloppy({ args: true, flags: true }), () =>
    t.pass('Parse does not bail')
  )
  const singleArgInput = ['unknown-arg']
  cmd.parse(singleArgInput)

  const multiArgInput = ['unknown-arg', 'unknown-arg']
  cmd.parse(multiArgInput)

  const noArgInput = []
  cmd.parse(noArgInput)

  const flagInput = ['--flag']
  cmd.parse(flagInput)

  const combinedInput = ['arg', '--flag', 'arg']
  cmd.parse(combinedInput)
})

test('auto --help|-h support', (t) => {
  const cmd = command('test')
  t.plan(2)
  const { log } = console
  console.log = (content) => {
    t.alike(content.split(/\r?\n/), ['test [flags]', '', 'Flags:', '  --help|-h   Show help', ''])
    console.log = log
  }
  t.is(cmd.parse(['--help']), null)
})

test('help --json support', (t) => {
  const cmd = command('test', command('help'))
  t.plan(1)
  const { log } = console
  console.log = (help) => {
    t.is(JSON.parse(help).name, 'test')
    console.log = log
  }
  cmd.parse(['help', '--json'])
})

test('help --json outputs flags and commands', (t) => {
  const cmd = command(
    'pear',
    command(
      'stage',
      summary('stage pear app'),
      description('more info\nabout staging pear app'),
      arg('<link>', 'App link key'),
      arg('[hidden]', 'Hidden arg').hide(),
      flag('--dry-run|-d', 'View the changes without applying them'),
      flag('--hidden', 'Hidden flag').hide(),
      command('run', summary('Run app')),
      command('hidden', summary('Hidden command')).hide()
    ),
    command('help')
  )
  const expected = {
    name: 'stage',
    summary: 'stage pear app',
    description: 'more info\nabout staging pear app',
    args: { '<link>': 'App link key' },
    flags: {
      '--dry-run|-d': 'View the changes without applying them',
      '--help|-h': 'Show help'
    },
    commands: {
      run: {
        name: 'run',
        summary: 'Run app',
        description: '',
        args: {},
        flags: { '--help|-h': 'Show help' },
        commands: {}
      }
    }
  }
  t.plan(4)
  const json = cmd.toJSON().commands.stage
  t.is(json.args['[hidden]'], 'Hidden arg')
  t.is(json.flags['--hidden'], 'Hidden flag')
  t.is(json.commands.hidden.summary, 'Hidden command')
  const { log } = console
  console.log = (help) => {
    t.alike(JSON.parse(help), expected)
    console.log = log
  }
  cmd.parse(['help', '--json', 'stage'])
})

test('parse - silent option', (t) => {
  t.plan(0)
  const cmd = command('test')
  const { log } = console
  console.log = () => {
    t.fail('Help logged')
    console.log = log
  }
  const input = ['-h']
  cmd.parse(input, { silent: true })
  t.end()
})

test('indices for boolean flag and aliased boolean flag', (t) => {
  const cmd = command('test', flag('--bar|-b', 'Test flag A'), flag('--foo|-f', 'Test flag B'))
  t.plan(4)
  cmd.parse(['--bar', '-f'])
  t.is(cmd.indices.flags.b, 0)
  t.is(cmd.indices.flags.f, 1)
  t.is(cmd.indices.flags.bar, 0)
  t.is(cmd.indices.flags.foo, 1)
})

test('indices for value flag and aliased value flag', (t) => {
  const cmd = command(
    'test',
    flag('--bar|-b [val] ', 'Test flag A'),
    flag('--foo|-f [val] ', 'Test flag B')
  )
  t.plan(4)
  cmd.parse(['--bar', 'val_a', '-f', 'val_b'])
  t.is(cmd.indices.flags.b, 1)
  t.is(cmd.indices.flags.f, 3)
  t.is(cmd.indices.flags.bar, 1)
  t.is(cmd.indices.flags.foo, 3)
})

test('single multiple flag index is an array', (t) => {
  const cmd = command('test', flag('--flag [val] ', 'Test flag').multiple())
  t.plan(1)
  cmd.parse(['--flag', 'val'])
  t.alike(cmd.indices.flags.flag, [1])
})

test('multiple flag index is an array', (t) => {
  const cmd = command('test', flag('--flag [val] ', 'Test flag').multiple())
  t.plan(1)
  cmd.parse(['--flag', 'val', '--flag', 'val2'])
  t.alike(cmd.indices.flags.flag, [1, 3])
})

test('hyphenated flag index is correct', (t) => {
  const cmd = command('test', flag('--flag-a|-f [val] ', 'Test flag'))
  t.plan(3)
  cmd.parse(['--flag-a', 'val'])
  t.alike(cmd.indices.flags['flag-a'], 1)
  t.alike(cmd.indices.flags.flagA, 1)
  t.alike(cmd.indices.flags.f, 1)
})

test('multiple hyphenated flag index is an array', (t) => {
  const cmd = command('test', flag('--flag-a|-f [val] ', 'Test flag').multiple())
  t.plan(3)
  cmd.parse(['--flag-a', 'val', '-f', 'val2'])
  t.alike(cmd.indices.flags.flagA, [1, 3])
  t.alike(cmd.indices.flags['flag-a'], [1, 3])
  t.alike(cmd.indices.flags.f, [1, 3])
})

test('parse run: false', (t) => {
  const cmd = command('test', () => t.fail())
  t.plan(2)
  t.is(cmd.name, 'test')
  cmd.parse([], { run: false })
  t.pass()
})

test('help flag should ignore required args', (t) => {
  const cmd = command('test', arg('<foo>'))
  t.execution(() => cmd.parse(['--help'], { silent: true }))
})

test('version flag should ignore required args', (t) => {
  const cmd = command('test', flag('--version|-v', 'Show version'), arg('<foo>'))

  t.plan(3)

  t.execution(() => cmd.parse(['--version']))
  t.execution(() => cmd.parse(['-v']))
  t.exception(() => cmd.parse([]), /MISSING_ARG: <foo>/)
})

test('definition object - basic modifiers + help output', (t) => {
  t.plan(7)

  const cmd = command({
    name: 'pear',
    summary: 'pear cli',
    header: 'Welcome',
    footer: 'Bye',
    'flag --log': 'log',
    'flag --multi [val]': ['multi', { multiple: true }],
    'flag --choices [val]': ['choices', { choices: ['a', 'b', 'c'] }],
    'flag --hidden': ['hidden', { hide: true }],
    'arg <req>': 'required',
    rest: '[...args]'
  })

  cmd.parse(['--log', '--choices', 'b', '--multi', 'x', '--multi=y', 'REQ', 'r1', 'r2'])
  t.ok(cmd.flags.log)
  t.is(cmd.flags.choices, 'b')
  t.alike(cmd.flags.multi, ['x', 'y'])
  t.is(cmd.args.req, 'REQ')
  t.alike(cmd.rest, ['r1', 'r2'])

  const help = cmd.help()
  t.ok(help.includes('--log'))
  t.absent(help.includes('--hidden'))
})

test('definition object - nested subcommand via { command: {...} }', (t) => {
  t.plan(5)

  const app = command({
    name: 'pear',
    summary: 'pear cli',
    header: 'Header text',
    footer: 'Footer text',
    command: {
      name: 'run',
      summary: 'run sum',
      'arg <link|channel>': 'link to run',
      'flag --store|-s [path]': 'store path'
    }
  })

  t.execution(() => app.parse(['run', '-s', '/tmp', 'pear://link'], { run: false }))

  const sub = app.parse(['run', '-s', '/tmp', 'pear://link'], { run: false })
  t.is(sub.name, 'run')
  t.is(sub.args.link, 'pear://link')
  t.is(sub.flags.store, '/tmp')

  const usage = app.usage('run')
  t.ok(usage.includes('pear run'))
})

test('add() - adds modifiers after creation and parses', (t) => {
  t.plan(7)

  const cmd = command('t')
  cmd.add(
    flag('--a', 'a'),
    flag('--multi [v]', 'm').multiple(),
    arg('<x>', 'x'),
    rest('[...r]', 'r')
  )

  cmd.parse(['--a', '--multi', '1', '--multi=2', 'X', 'r1', 'r2'])
  t.ok(cmd.flags.a)
  t.alike(cmd.flags.multi, ['1', '2'])
  t.is(cmd.args.x, 'X')
  t.alike(cmd.rest, ['r1', 'r2'])

  const help = cmd.help()
  t.ok(help.includes('--a'))
  t.ok(help.includes('--multi'))
  t.ok(help.includes('--help|-h'))
})

test('add() - accepts definition object + applies adjusters', async (t) => {
  t.plan(5)

  const cmd = command('lazy-add')
  await new Promise((resolve) => setImmediate(resolve))
  cmd.add({
    'flag --multiple [v]': ['m', { multiple: true }],
    'flag --hidden': ['hidden', { hide: true }],
    'arg <req>': 'req'
  })

  cmd.parse(['--multiple', 'a', '--multiple=b', 'R'])
  t.alike(cmd.flags.multiple, ['a', 'b'])
  t.is(cmd.args.req, 'R')

  const help = cmd.help()
  t.ok(help.includes('--multiple'))
  t.absent(help.includes('--hidden'))
  t.ok(help.includes('--help|-h'))
})

test('add() - runner replacement', (t) => {
  t.plan(2)

  const cmd = command('t', () => t.fail('old runner should not run'))
  cmd.add(() => t.pass('new runner ran'))
  cmd.parse([])

  cmd.add(() => t.pass('runner replaced again'))
  cmd.parse([])
})

test('.hint(text) stores extended help and chains, without disturbing parsing', (t) => {
  t.plan(8)

  const f = flag('--fuel [fuel]', 'drive type').hint('Antimatter is experimental.')
  t.is(f.hintText, 'Antimatter is experimental.', 'flag hint stored')

  const a = arg('<vehicle>', 'hull id').hint('e.g. MRDN-7')
  t.is(a.hintText, 'e.g. MRDN-7', 'arg hint stored')

  const r = rest('[extra...]', 'passthrough').hint('forwarded verbatim')
  t.is(r.hintText, 'forwarded verbatim', 'rest hint stored')

  const cmd = command('launch', flag('--x'), () => {}).hint('Gets a hull off the ground.')
  t.is(cmd.hintText, 'Gets a hull off the ground.', 'command hint stored')

  t.is(flag('--y').hintText, '', 'hint defaults to empty')
  const chained = flag('--z [z]', 'z')
  t.is(chained.hint('note'), chained, 'hint() is chainable')

  const c2 = command('t', arg('<v>', 'v').hint('h'), flag('--m [m]', 'm').hint('h2'), (c) => {
    t.is(c.args.v, 'hello', 'arg still parses with a hint')
    t.is(c.flags.m, 'x', 'flag still parses with a hint')
  })
  c2.parse(['hello', '--m', 'x'])
})

test('negative numbers are read as flag values and args, not as short flags', (t) => {
  const cmd = command(
    'test',
    flag('--num|-n <signed>', 'number flag'),
    arg('<number>', 'number arg')
  )
  t.plan(4)
  cmd.parse(['--num', '-1', '-999'])
  t.is(cmd.flags.num, '-1')
  t.is(cmd.args.number, '-999')
  cmd.parse(['-n', '-1.5', '-.5'])
  t.is(cmd.flags.num, '-1.5')
  t.is(cmd.args.number, '-.5')
})

test('negative numbers in exponent form are values', (t) => {
  const cmd = command('test', flag('--num <signed>', 'number flag'))
  t.plan(1)
  cmd.parse(['--num', '-1e3'])
  t.is(cmd.flags.num, '-1e3')
})

test('negative-looking tokens that are not numbers are still short flags', (t) => {
  const cmd = command('test', flag('-a', 'a'), flag('-b', 'b'), arg('[x]', 'x'))
  t.plan(3)
  cmd.parse(['-ab'])
  t.is(cmd.flags.a, true)
  t.is(cmd.flags.b, true)
  t.is(cmd.args.x, undefined)
})

test('a command with a digit short flag keeps reading -<digit> as that flag', (t) => {
  const cmd = command('test', flag('--one|-1', 'one'), arg('[x]', 'x'))
  t.plan(2)
  cmd.parse(['-1'])
  t.is(cmd.flags.one, true)
  t.is(cmd.args.x, undefined)
})

test('negative numbers reach a subcommand flag', (t) => {
  const sub = command('move', flag('--by <delta>', 'delta'))
  const cmd = command('root', sub)
  t.plan(1)
  cmd.parse(['move', '--by', '-3'])
  t.is(sub.flags.by, '-3')
})

test('empty inline flag values do not consume the next argument', (t) => {
  const cmd = command('test', flag('--name|-n <value>'), arg('<file>'))

  t.is(cmd.parse(['--name=', 'file.txt'], { run: false, bails: false }), cmd)
  t.is(cmd.flags.name, '')
  t.is(cmd.flags.n, '')
  t.is(cmd.args.file, 'file.txt')
  t.is(cmd.indices.flags.name, 0)
  t.is(cmd.indices.args.file, 1)
})

test('empty separate flag values satisfy required values', (t) => {
  for (const name of ['--name', '-n']) {
    const cmd = command('test', flag('--name|-n <value>'), flag('--verbose|-v'))

    t.is(cmd.parse([name, '', '--verbose'], { run: false, bails: false }), cmd)
    t.is(cmd.flags.name, '')
    t.is(cmd.flags.n, '')
    t.is(cmd.flags.verbose, true)
    t.is(cmd.indices.flags.name, 1)
  }
})

test('explicit empty flag values override defaults', (t) => {
  for (const input of [['--name='], ['--name', '']]) {
    for (const spec of ['--name [value]', '--name <value>']) {
      const cmd = command('test', flag(spec).default('fallback'))

      t.is(cmd.parse(input, { run: false, bails: false }), cmd)
      t.is(cmd.flags.name, '')
    }
  }
})

test('empty flag values respect choices', (t) => {
  for (const input of [['--name='], ['--name', '']]) {
    const allowed = command('test', flag('--name <value>').choices(['', 'other']))
    t.is(allowed.parse(input, { run: false, bails: false }), allowed)
    t.is(allowed.flags.name, '')

    const rejected = command('test', flag('--name <value>').choices(['other']))
    t.is(rejected.parse(input, { run: false, bails: false }), null)
  }
})

test('multiple flags retain empty values', (t) => {
  const cmd = command('test', flag('--name|-n <value>').multiple())

  t.is(cmd.parse(['--name=', '-n', '', '--name=other'], { run: false, bails: false }), cmd)
  t.alike(cmd.flags.name, ['', '', 'other'])
  t.alike(cmd.flags.n, ['', '', 'other'])
})

test('multiple flags retain indices across inline and separate values', (t) => {
  const cases = [
    { input: ['--name=', '-n', 'x'], values: ['', 'x'], indices: [0, 2] },
    { input: ['--verbose', '--name=', '-n', 'x'], values: ['', 'x'], indices: [1, 3] },
    {
      input: ['--verbose', '-n', '', '--name=x', '-n', ''],
      values: ['', 'x', ''],
      indices: [2, 3, 5]
    },
    {
      input: ['--verbose', '--name', '', '--name=x', '--name', ''],
      values: ['', 'x', ''],
      indices: [2, 3, 5]
    },
    {
      input: ['--verbose', '--name=', '--name=x', '--name='],
      values: ['', 'x', ''],
      indices: [1, 2, 3]
    },
    { input: ['--name=', '--name=x'], values: ['', 'x'], indices: [0, 1] }
  ]

  for (const { input, values, indices } of cases) {
    const cmd = command('test', flag('--verbose'), flag('--name|-n <value>').multiple())

    t.is(cmd.parse(input, { run: false, bails: false }), cmd)
    t.alike(cmd.flags.name, values)
    t.alike(cmd.flags.n, values)
    t.alike(cmd.indices.flags.name, indices)
    t.alike(cmd.indices.flags.n, indices)
    t.is(cmd.flags.verbose, input.includes('--verbose'))
    t.is(cmd.indices.flags.verbose, input.includes('--verbose') ? 0 : undefined)
  }
})

test('multiple inline flags retain canonical and alias indices', (t) => {
  const cmd = command('test', flag('--verbose'), flag('--item-name|-i <value>').multiple())

  t.is(cmd.parse(['--verbose', '--item-name=', '-i', 'x'], { run: false, bails: false }), cmd)
  t.alike(cmd.flags.itemName, ['', 'x'])
  t.alike(cmd.flags.i, ['', 'x'])
  t.alike(cmd.indices.flags.itemName, [1, 3])
  t.alike(cmd.indices.flags['item-name'], [1, 3])
  t.alike(cmd.indices.flags.i, [1, 3])
})

test('single inline flags retain scalar indices', (t) => {
  const cmd = command('test', flag('--verbose'), flag('--name|-n <value>'))

  t.is(cmd.parse(['--verbose', '--name=', '-n', 'x'], { run: false, bails: false }), cmd)
  t.is(cmd.flags.name, 'x')
  t.is(cmd.flags.n, 'x')
  t.is(cmd.indices.flags.name, 3)
  t.is(cmd.indices.flags.n, 3)
  t.is(cmd.flags.verbose, true)
  t.is(cmd.indices.flags.verbose, 0)
})
