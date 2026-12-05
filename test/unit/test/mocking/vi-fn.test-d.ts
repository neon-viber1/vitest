import type { Mock, MockContext, MockResult, MockSettledResult } from 'vitest'
import { expectTypeOf, test, vi } from 'vitest'

type Procedure = (...args: any[]) => any

test('spy.mock when implementation is a class', () => {
  class Klass {
    constructor(_a: string, _b?: number) {
      // ...
    }

    static getType() {
      return 'Klass'
    }
  }

  const Mock = vi.fn(Klass)

  expectTypeOf(Mock.mock.calls).toEqualTypeOf<[a: string, b?: number][]>()
  expectTypeOf(Mock.mock.results).toEqualTypeOf<MockResult<Klass>[]>()
  expectTypeOf(Mock.mock.contexts).toEqualTypeOf<Klass[]>()
  expectTypeOf(Mock.mock.instances).toEqualTypeOf<Klass[]>()
  expectTypeOf(Mock.mock.invocationCallOrder).toEqualTypeOf<number[]>()
  expectTypeOf(Mock.mock.settledResults).toEqualTypeOf<MockSettledResult<Klass>[]>()
  expectTypeOf(Mock.mock.lastCall).toEqualTypeOf<[a: string, b?: number] | undefined>()

  // static properties are defined
  expectTypeOf(Mock.getType).toBeFunction()
  expectTypeOf(Mock.getType).returns.toBeString()

  expectTypeOf(Mock).constructorParameters.toEqualTypeOf<[a: string, b?: number]>()
  expectTypeOf(Mock).instance.toEqualTypeOf<Klass>()
})

test('spy.mock when implementation is a class-like function', () => {
  function Klass(this: typeof Klass, _a: string, _b?: number) {
    // ...
  }

  const Mock = vi.fn(Klass)

  expectTypeOf(Mock.mock.calls).toEqualTypeOf<[a: string, b?: number][]>()
  expectTypeOf(Mock.mock.results).toEqualTypeOf<MockResult<void>[]>()
  expectTypeOf(Mock.mock.contexts).toEqualTypeOf<(typeof Klass)[]>()
  expectTypeOf(Mock.mock.instances).toEqualTypeOf<(typeof Klass)[]>()
  expectTypeOf(Mock.mock.invocationCallOrder).toEqualTypeOf<number[]>()
  expectTypeOf(Mock.mock.settledResults).toEqualTypeOf<MockSettledResult<void>[]>()
  expectTypeOf(Mock.mock.lastCall).toEqualTypeOf<[a: string, b?: number] | undefined>()

  expectTypeOf(Mock).constructorParameters.toEqualTypeOf<[a: string, b?: number]>()
})

test('spy.mock when implementation is a normal function', () => {
  function FN(_a: string, _b?: number) {
    return 42
  }

  const Mock = vi.fn(FN)

  expectTypeOf(Mock.mock.calls).toEqualTypeOf<[a: string, b?: number][]>()
  expectTypeOf(Mock.mock.results).toEqualTypeOf<MockResult<number>[]>()
  expectTypeOf(Mock.mock.contexts).toEqualTypeOf<unknown[]>()
  expectTypeOf(Mock.mock.instances).toEqualTypeOf<unknown[]>()
  expectTypeOf(Mock.mock.invocationCallOrder).toEqualTypeOf<number[]>()
  expectTypeOf(Mock.mock.settledResults).toEqualTypeOf<MockSettledResult<number>[]>()
  expectTypeOf(Mock.mock.lastCall).toEqualTypeOf<[a: string, b?: number] | undefined>()

  expectTypeOf(Mock).constructorParameters.toEqualTypeOf<[a: string, b?: number]>()
})

test('can call a function mock with and without new', () => {
  const Mock = vi.fn(function fn(this: any) {
    this.test = true
  })

  const _mockClass = new Mock()
  const _mockFn = Mock()
})

test('cannot call class mock without new', () => {
  const Mock = vi.fn(class {})

  const _mockClass = new Mock()
  // @ts-expect-error value is not callable
  const _mockFn = Mock()
})

test('spying on a function that supports new', () => {
  interface ReturnClass {}
  interface BothFnAndClass {
    new (): ReturnClass
    (): ReturnClass
  }

  const Mock = vi.fn(function R() {} as BothFnAndClass)

  // supports new
  const _mockClass = new Mock()
  // supports T()
  const _mockFn = Mock()
})

test('withImplementation returns correct type', () => {
  const spy = vi.fn()

  const result42 = spy.withImplementation(
    () => {},
    () => {
      return 42
    },
  )
  expectTypeOf(result42).toEqualTypeOf<Mock<Procedure>>()

  const resultObject = spy.withImplementation(
    () => {},
    () => {
      return { then: () => 42 }
    },
  )
  expectTypeOf(resultObject).toEqualTypeOf<Mock<Procedure>>()

  const resultVoid = spy.withImplementation(
    () => {},
    () => {},
  )
  expectTypeOf(resultVoid).toEqualTypeOf<Mock<Procedure>>()

  const promise42 = spy.withImplementation(
    () => {},
    async () => {
      return 42
    },
  )
  expectTypeOf(promise42).toEqualTypeOf<Promise<Mock<Procedure>>>()

  const promiseObject = spy.withImplementation(
    () => {},
    async () => {
      return { hello: () => 42 }
    },
  )
  expectTypeOf(promiseObject).toEqualTypeOf<Promise<Mock<Procedure>>>()

  const promiseVoid = spy.withImplementation(
    () => {},
    async () => {},
  )
  expectTypeOf(promiseVoid).toEqualTypeOf<Promise<Mock<Procedure>>>()

  const promisePromise = spy.withImplementation(
    () => {},
    () => {
      return Promise.resolve()
    },
  )
  expectTypeOf(promisePromise).toEqualTypeOf<Promise<Mock<Procedure>>>()
})

test('mock of a generic function keeps its generics', () => {
  function identity<U>(value: U): U {
    return value
  }

  const mock = vi.fn<typeof identity>()

  const _fn: typeof identity = mock
  expectTypeOf(mock('a')).toEqualTypeOf<string>()
  expectTypeOf(mock(1)).toEqualTypeOf<number>()
  expectTypeOf(mock).toExtend<typeof identity>()
})

test('spy and vi.mocked of a generic function keep its generics', () => {
  const obj = {
    method<U>(value: U): U {
      return value
    },
  }

  const spy = vi.spyOn(obj, 'method')
  const _method: typeof obj.method = spy
  expectTypeOf(spy('a')).toEqualTypeOf<string>()
  expectTypeOf(vi.mocked(obj.method)(1)).toEqualTypeOf<number>()
})

test('mock of a generic method can override the method', () => {
  interface MyInterface {
    someFunction: <U>(a: number) => U
  }
  interface MyMockedInterface extends MyInterface {
    someFunction: Mock<MyInterface['someFunction']>
  }

  const mocked: MyMockedInterface = { someFunction: vi.fn<MyInterface['someFunction']>() }
  const _original: MyInterface = mocked
  expectTypeOf(mocked.someFunction<string>(1)).toEqualTypeOf<string>()
})

test('mock of an overloaded function keeps its overloads', () => {
  interface Overloaded {
    (x: string): string
    (x: number): number
  }

  const mock = vi.fn<Overloaded>()

  const _fn: Overloaded = mock
  expectTypeOf(mock('a')).toEqualTypeOf<string>()
  expectTypeOf(mock(1)).toEqualTypeOf<number>()
})

test('mock of a class keeps its construct signature', () => {
  class Dog {
    constructor(public name: string) {}
  }
  class Box<U> {
    constructor(public value: U) {}
  }

  const DogMock = vi.fn(Dog)
  const BoxMock = vi.fn(Box)

  const _dog: typeof Dog = DogMock
  const _box: typeof Box = BoxMock
  expectTypeOf(new DogMock('a')).toEqualTypeOf<Dog>()
  expectTypeOf(new BoxMock(1)).toEqualTypeOf<Box<number>>()
  // @ts-expect-error wrong constructor argument
  const _wrong = new DogMock(1)
})

test('mock of a plain function can still be called with new', () => {
  function MyEs5Class(this: { status: string }) {
    this.status = 'initialized'
  }

  const Mock = vi.fn<typeof MyEs5Class>()

  expectTypeOf(new Mock()).toEqualTypeOf<void>()
  expectTypeOf(Mock()).toEqualTypeOf<void>()
})

test('mock of a function keeps its static properties', () => {
  const fn = Object.assign((x: number) => x, { meta: 'a' })

  const mock = vi.fn(fn)

  expectTypeOf(mock.meta).toEqualTypeOf<string>()
  expectTypeOf(mock(1)).toEqualTypeOf<number>()
})

test('mock without a type argument accepts any arguments', () => {
  const Mock = vi.fn()

  expectTypeOf(Mock(1, 'a', {})).toEqualTypeOf<any>()
  expectTypeOf(new Mock(1, 'a', {})).toEqualTypeOf<any>()
  expectTypeOf(Mock).toEqualTypeOf<Mock<Procedure>>()
})

test('mock of any is not any', () => {
  const Mock = vi.fn<any>()

  expectTypeOf(Mock).not.toBeAny()
  expectTypeOf(Mock.mock).toEqualTypeOf<MockContext<any>>()
  // @ts-expect-error unknown mock state property
  const _typo = Mock.mock.calsl
  expectTypeOf(Mock(1, 'a')).toBeAny()
  expectTypeOf(new Mock(1, 'a')).toBeAny()
  const _fn: (x: number) => string = Mock
})

test('mock state of a generic function uses concrete types', () => {
  function identity<U>(value: U): U {
    return value
  }

  const mock = vi.fn<typeof identity>()

  expectTypeOf(mock.mock.calls).toEqualTypeOf<[value: unknown][]>()
  expectTypeOf(mock.mock.lastCall).toEqualTypeOf<[value: unknown] | undefined>()
  expectTypeOf(mock.mock.results).toEqualTypeOf<MockResult<unknown>[]>()
  expectTypeOf(mock.mockReturnValue).parameter(0).toEqualTypeOf<unknown>()
  expectTypeOf(mock.mockImplementation).parameter(0).toEqualTypeOf<(value: unknown) => unknown>()
  expectTypeOf<ReturnType<typeof mock>>().toEqualTypeOf<unknown>()
  expectTypeOf<Parameters<typeof mock>>().toEqualTypeOf<[value: unknown]>()
})

test('mock of a function with a this type can be called without it', () => {
  const mock = vi.fn<(this: { a: number }, x: number) => number>()

  expectTypeOf(mock(1)).toEqualTypeOf<number>()
  expectTypeOf(mock.call({ a: 1 }, 1)).toEqualTypeOf<number>()
})

test('mock rejects wrong argument types', () => {
  const mock = vi.fn<(x: number) => void>()

  // @ts-expect-error wrong argument type
  mock('a')
  // @ts-expect-error missing argument
  mock()
})

test('vi.when infers the mocked function type', () => {
  const mock = vi.fn<(x: number) => string>()

  vi.when(mock).calledWith(1).thenReturn('a')
  // @ts-expect-error wrong argument type
  vi.when(mock).calledWith('a')
  vi.when(vi.fn()).calledWith(0).thenReturn(0)
})
