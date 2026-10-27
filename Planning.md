
# Expense Tracker
## Purpose
The purpose of this project is to create a React Website where the people in my household can manage shared expenses to determine who owes who money. This will be very similar to Splitwise, but without the transaction limit and with the ability to query stats.

We currently use a Google Sheet to do this, and while it works, the length of the data is making it more and more difficult to add expenses to the bottom of the sheet. This website should elevate that making it easier to add an expense (either through the website or through an accompanying discord bot).

## Brainstorming Requirements
- [ ] CRUD Operations on Expenses.
	- [ ] The user should be able to define an expense, as well as the split percentage based on the members of their household.
 	- [ ] The Expense Data Structure should mark if it is a one time expense or a reoccurring one.
- [ ] CRUD Operations on the Household
	- [ ] Users should be able to create a household? First one to create it is an admin?
	- [ ] Each Household should have a list of members
	- [ ] Each Household should have a list of administrators
	- [ ] The Administrators should have the ability to add or remove users.
	- [ ] There should be a shareable key that household members can give to others for them to request access
	- [ ] Administrators should be able to regenerate the root key. Honestly it might be smart to have a root key, then some salt/time stamp manipulation so the raw key isn't the one being shared.
- [ ] CRUD Operations on the User
	- [ ] The user should be able to request access to an existing household
	- [ ] The user should be able to remove themselves from an existing household
	- [ ] The user should be able to update their display name.
	- [ ] The user should be able to link their discord handle (NTH, not required for start).

## Potential Interfaces / Data Structures
### Household
- Identifying Name: This can be changed by administrators
	- Data Type: String
- Administrator List: These are the list of users who are administrators.
	- Data Type: List of UUIDs
- Household Members:
	- Data Type: List of UUIDs
### User
- Display Name: string
- Email: string
- Household IDs: unique id for the household?
	- This might be a list of ids. Depends on if I'm going for a group split or a household split.
- Discord ID: not sure how to store this.
### Expense
- Date: timestamp
- Name: string
- Description: string
- Household ID: unique ID for household
- Split percentages?
	- This one is going to be interesting. Maybe a dictionary with all the impacted users and their percentage.
	- Will need to verify at time of input that the percentage is 100%
- Tags - array of strings
	- This would be nice to have.
- One Time / Reoccurring
	- If reoccurring, when is it reoccurring (weekly, monthly, yearly)

## Technology Stack
	- The website itself should be written in React, utilizing MaterialUI.
	- The backend is Supabase. When the user connects to the website, the expenses should be fetched from Supabase. When CRUD operations are performed on the expenses, they should be reflected in Supabase.
	- The project should use React-Query

## Workflow
	- The user should authenticate to Supabase using their google accounts.
	- Once logged in the first page should be a Dashboard that contains an overview of how much they owe/are owed, a button to create a new expense, and a table displaying the 10 most recent expenses.
		- There should be an option to view expenses in more detail.
	- There should be a settings page that allows the user to specify their default currency
	- There should be a section that allows them to manage a household (perform CRUD operations).
		- If they are not the administrator of a house, then they should have the ability to leave their current house, create a new one, or input a code to join a new one.
