# Naming

A name has one job: say what a variable holds, what a function does, or what kind of object a class produces. When names do that, the reader never opens the body to find out. Examples are pseudocode, the language guides carry the casing and conventions.

## Variables and properties

Prefer the specific noun the domain uses, `customer` over `user` when the code does customer work.

A name describes, it does not narrate. `loggedInUser` says everything `loggedInUserAuthenticatedByEmailAndPassword` says, in a quarter of the space.

## Functions and methods

A bare noun as a function name reads like a property. `email()` and `user()` mislead, `getEmail()` and `findUser()` say what happens.

Specific beats generic: `createUser()` over `create()`, `processTransaction()` over `process()`. `handle`, `process`, `manage`, `do` and `data` are placeholders. Replace them with the actual verb and the actual noun.

## Classes

A static or utility class is a container and is named for what it contains.

## Consistency

One concept, one word. When the project fetches with `fetch`, every new fetch is `fetchX`, never `getX` or `retrieveX`. Which word wins is settled by the neighbouring code, not by preference. Read before naming.

## Misleading names

An existing name that says the wrong thing, such as a `login` that also creates the user, is not adopted because it is there. The rename policy in [../SKILL.md](../SKILL.md) under Renaming decides whether you rename now or propose.
