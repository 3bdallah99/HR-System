using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Domain.Enums
{
	public enum AttendanceStatus
	{
		Present,
		Absent,
		Late,
		HalfDay,
		OnLeave,
		/// <summary>Weekly day off (Friday): neither a present nor an absent day.</summary>
		Weekend
	}
}
