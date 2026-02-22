use anchor_lang::prelude::*;

declare_id!("FxsNLJWLnBaEzyimagDwLuvkhD58DC3TRg4vC9QHNSCH");

#[program]
pub mod metaplex_id_card {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        msg!("Greetings from: {:?}", ctx.program_id);
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize {}
